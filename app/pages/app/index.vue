<script setup lang="ts">
import type { Category, Customer, RequestItem, RequestStatus } from '#shared/types'
import { PRIORITY_LABELS, STATUS_LABELS } from '#shared/transitions'

const route = useRoute()
const router = useRouter()
const apiError = useApiError()

// Фильтры и поиск — URL state: переживают обновление страницы (fix: потеря состояния после refresh)
const filters = computed(() => ({
  status: (route.query.status as RequestStatus | 'all') || 'all',
  q: (route.query.q as string) || '',
}))

// Текст в поле поиска — local state; в URL уходит с debounce
const searchInput = ref(filters.value.q)
let debounceTimer: ReturnType<typeof setTimeout> | undefined

function setFilter(patch: { status?: string; q?: string }) {
  const query = { ...route.query }
  if (patch.status !== undefined) {
    if (patch.status === 'all') delete query.status
    else query.status = patch.status
  }
  if (patch.q !== undefined) {
    if (!patch.q) delete query.q
    else query.q = patch.q
  }
  router.replace({ query })
}

function onSearchInput() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => setFilter({ q: searchInput.value.trim() }), 300)
}

// Загрузка списка: «побеждает» только последний запрос — устаревший ответ
// медленного запроса не перезапишет результат более нового (fix: гонка поиска)
const requests = ref<RequestItem[]>([])
const loading = ref(true)

const latest = useLatestQuery(async (status: string, q: string) => {
  const params = new URLSearchParams()
  if (status !== 'all') params.set('status', status)
  if (q) params.set('q', q)
  return $fetch<{ requests: RequestItem[] }>(`/api/requests?${params}`)
})

async function reload() {
  loading.value = true
  try {
    const res = await latest.run(filters.value.status, filters.value.q)
    if (res !== null) requests.value = res.requests
  } catch (err) {
    await apiError.handle(err)
  } finally {
    loading.value = false
  }
}

watch(filters, reload)
onMounted(reload)

// создание заявки
const creating = ref(false)
const form = ref({ title: '', description: '', priority: 'medium', customerId: 0, categoryId: 0 })
const formError = ref('')
const customers = ref<Customer[]>([])
const categories = ref<Category[]>([])

// Защита от двойной отправки формы создания
const createFlight = useSingleFlight(async () => {
  return await $fetch('/api/requests', { method: 'POST', body: form.value })
})

// Справочники грузим ДО открытия модалки — иначе можно отправить форму
// с customerId/categoryId = 0, пока options ещё не подгружены
async function openCreate() {
  formError.value = ''
  if (customers.value.length === 0) {
    const [c, k] = await Promise.all([
      $fetch<{ customers: Customer[] }>('/api/customers'),
      $fetch<{ categories: Category[] }>('/api/categories'),
    ])
    customers.value = c.customers
    categories.value = k.categories
  }
  form.value.customerId = customers.value[0]?.id ?? 0
  form.value.categoryId = categories.value[0]?.id ?? 0
  creating.value = true
}

async function submitCreate() {
  formError.value = ''
  try {
    const created = await createFlight.run()
    if (created === undefined) return // уже отправляется
    creating.value = false
    form.value = { title: '', description: '', priority: 'medium', customerId: 0, categoryId: 0 }
    await reload()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string; data?: { issues?: string[] } } }
    const issues = e?.data?.data?.issues
    formError.value = issues?.length ? issues.join('; ') : (e?.data?.statusMessage ?? 'Не удалось создать заявку')
  }
}

const statusClasses: Record<string, string> = {
  new: 'bg-sky-100 text-sky-800',
  in_progress: 'bg-amber-100 text-amber-800',
  review: 'bg-violet-100 text-violet-800',
  done: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-slate-200 text-slate-600',
}
</script>

<template>
  <section>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold">Заявки</h1>
        <p class="mt-0.5 text-sm text-slate-500">
          Показаны только те заявки, к которым у вас есть доступ по роли
        </p>
      </div>
      <button
        type="button"
        class="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        @click="openCreate"
      >
        + Новая заявка
      </button>
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-2">
      <input
        v-model="searchInput"
        type="search"
        placeholder="Поиск по номеру, названию, описанию…"
        class="w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
        @input="onSearchInput"
      />
      <button
        v-for="(label, key) in { all: 'Все', ...STATUS_LABELS }"
        :key="key"
        type="button"
        class="cursor-pointer rounded-full border px-3 py-1 text-sm transition-colors"
        :class="filters.status === key ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white hover:bg-slate-50'"
        @click="setFilter({ status: key })"
      >
        {{ label }}
      </button>
    </div>

    <div v-if="loading && requests.length === 0" class="mt-16 text-center text-slate-500">Загружаем…</div>

    <div v-else-if="requests.length === 0" class="mt-16 text-center text-slate-500">
      По выбранным фильтрам заявок не найдено
    </div>

    <div v-else class="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      <NuxtLink
        v-for="request in requests"
        :key="request.id"
        :to="`/requests/${request.id}`"
        class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
      >
        <div class="flex items-center gap-2">
          <span class="text-xs font-semibold text-slate-400">{{ request.code }}</span>
          <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="statusClasses[request.status]">
            {{ STATUS_LABELS[request.status] }}
          </span>
        </div>
        <h3 class="mt-1 truncate font-semibold">{{ request.title }}</h3>
        <p class="mt-1 line-clamp-2 text-sm text-slate-500">{{ request.description }}</p>
        <div class="mt-3 flex items-center justify-between text-xs text-slate-400">
          <span>Приоритет: {{ PRIORITY_LABELS[request.priority] }}</span>
          <span>{{ request.assigneeName ?? 'Не назначена' }}</span>
        </div>
      </NuxtLink>
    </div>

    <!-- Создание заявки -->
    <div v-if="creating" class="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4" @click.self="creating = false">
      <div class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <h2 class="text-lg font-bold">Новая заявка</h2>
        <form class="mt-4 grid gap-3" @submit.prevent="submitCreate">
          <label class="grid gap-1 text-sm">
            <span class="text-slate-600">Название</span>
            <input v-model="form.title" required minlength="3" class="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <label class="grid gap-1 text-sm">
            <span class="text-slate-600">Описание</span>
            <textarea v-model="form.description" required minlength="10" rows="3" class="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <div class="grid grid-cols-3 gap-3">
            <label class="grid gap-1 text-sm">
              <span class="text-slate-600">Приоритет</span>
              <select v-model="form.priority" class="cursor-pointer rounded-lg border border-slate-200 px-2 py-2 text-sm">
                <option v-for="(label, key) in PRIORITY_LABELS" :key="key" :value="key">{{ label }}</option>
              </select>
            </label>
            <label class="grid gap-1 text-sm">
              <span class="text-slate-600">Заказчик</span>
              <select v-model.number="form.customerId" class="cursor-pointer rounded-lg border border-slate-200 px-2 py-2 text-sm">
                <option v-for="c in customers" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </label>
            <label class="grid gap-1 text-sm">
              <span class="text-slate-600">Категория</span>
              <select v-model.number="form.categoryId" class="cursor-pointer rounded-lg border border-slate-200 px-2 py-2 text-sm">
                <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </label>
          </div>

          <p v-if="formError" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ formError }}</p>

          <div class="flex justify-end gap-2">
            <button type="button" class="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50" @click="creating = false">
              Отмена
            </button>
            <button type="submit" :disabled="createFlight.pending.value" class="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50">
              {{ createFlight.pending.value ? 'Создаём…' : 'Создать' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
