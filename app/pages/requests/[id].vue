<script setup lang="ts">
import type { CommentItem, RequestItem, RequestStatus, UserListItem } from '#shared/types'
import { allowedTransitions, PRIORITY_LABELS, STATUS_LABELS } from '#shared/transitions'

const route = useRoute()
const auth = useAuthStore()
const id = Number(route.params.id)

const { data, refresh, error: fetchError } = await useFetch<{ request: RequestItem }>(`/api/requests/${id}`)

// заявки нет или нет доступа → настоящий HTTP 404 со страницей ошибки
if (fetchError.value?.statusCode === 404) {
  throw createError({ statusCode: 404, statusMessage: 'Заявка не найдена', fatal: true })
}

const request = computed(() => data.value?.request ?? null)

const commentsData = await useFetch<{ comments: CommentItem[] }>(`/api/requests/${id}/comments`)
const comments = computed(() => commentsData.data.value?.comments ?? [])

const error = ref('')
const info = ref('')
const apiError = useApiError()

async function showError(err: unknown) {
  // 401 обрабатывается внутри (разлогин + редирект); остальное показываем на странице
  error.value = await apiError.handle(err)
}

// --- переходы статусов: кнопки строятся из shared-правил, сервер их же проверяет ---
const nextStatuses = computed<RequestStatus[]>(() => {
  const r = request.value
  if (!r || !auth.user) return []
  return allowedTransitions(r.status, {
    role: auth.user.role,
    userId: auth.user.id,
    assigneeId: r.assigneeId,
    authorId: r.authorId,
  })
})

async function changeStatus(status: RequestStatus) {
  try {
    await $fetch(`/api/requests/${id}`, { method: 'PATCH', body: { status } })
    info.value = `Статус изменён на «${STATUS_LABELS[status]}»`
    setTimeout(() => (info.value = ''), 3000)
    await refresh()
  } catch (err) {
    showError(err)
  }
}

// --- приоритет ---
async function changePriority(event: Event) {
  try {
    await $fetch(`/api/requests/${id}`, {
      method: 'PATCH',
      body: { priority: (event.target as HTMLSelectElement).value },
    })
    await refresh()
  } catch (err) {
    showError(err)
    await refresh()
  }
}

// --- исполнитель (operator/admin) ---
const staff = ref<UserListItem[]>([])
const canAssign = computed(() => auth.user?.role === 'operator' || auth.user?.role === 'admin')

// список сотрудников грузим только на клиенте — иначе при SSR нет cookie сессии
onMounted(async () => {
  if (!canAssign.value || staff.value.length) return
  try {
    const res = await $fetch<{ users: UserListItem[] }>('/api/users')
    staff.value = res.users
  } catch {
    // список недоступен — селект просто не появится
  }
})

async function changeAssignee(event: Event) {
  const raw = (event.target as HTMLSelectElement).value
  try {
    await $fetch(`/api/requests/${id}`, {
      method: 'PATCH',
      body: { assigneeId: raw ? Number(raw) : null },
    })
    await refresh()
  } catch (err) {
    showError(err)
    await refresh()
  }
}

// --- комментарии ---
// useSingleFlight не даёт отправить комментарий дважды (двойной клик, Enter во время отправки)
const commentText = ref('')
const commentFlight = useSingleFlight(async (text: string) => {
  await $fetch(`/api/requests/${id}/comments`, { method: 'POST', body: { text } })
  commentText.value = ''
  await commentsData.refresh()
})
const sending = commentFlight.pending

async function submitComment() {
  const text = commentText.value.trim()
  if (!text) return
  try {
    await commentFlight.run(text)
  } catch (err) {
    await showError(err)
  }
}

// Даты форматируем в UTC: сервер и клиент могут быть в разных часовых поясах,
// локальное форматирование давало hydration mismatch (fix: единый UTC на обеих сторонах)
function formatDate(iso: string) {
  const d = new Date(iso)
  return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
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
    <NuxtLink to="/app" class="inline-flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-500">
      ← Назад к списку
    </NuxtLink>

    <div v-if="!request" class="mt-16 text-center text-slate-500">Заявка не найдена или у вас нет к ней доступа</div>

    <div v-else class="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-sm font-semibold text-slate-400">{{ request.code }}</span>
          <span class="rounded-full px-2.5 py-0.5 text-xs font-medium" :class="statusClasses[request.status]">
            {{ STATUS_LABELS[request.status] }}
          </span>
        </div>
        <h1 class="mt-2 text-xl font-bold">{{ request.title }}</h1>
        <p class="mt-2 text-slate-600">{{ request.description }}</p>
        <div class="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-400">
          <span>Автор: {{ request.authorName }}</span>
          <span>Заказчик: {{ request.customerName }} · {{ request.categoryName }}</span>
          <span>Создана: {{ formatDate(request.createdAt) }}</span>
          <span>Обновлена: {{ formatDate(request.updatedAt) }}</span>
        </div>

        <div class="mt-6 border-t border-slate-100 pt-4">
          <h2 class="text-sm font-semibold">Комментарии ({{ comments.length }})</h2>
          <ul v-if="comments.length" class="mt-3 flex flex-col gap-3">
            <li v-for="comment in comments" :key="comment.id">
              <p class="text-sm">
                <span class="font-medium">{{ comment.authorName }}</span>
                <span class="ml-2 text-xs text-slate-400">{{ formatDate(comment.createdAt) }}</span>
              </p>
              <p class="mt-0.5 text-sm text-slate-600">{{ comment.text }}</p>
            </li>
          </ul>
          <p v-else class="mt-3 text-sm text-slate-400">Комментариев пока нет.</p>

          <form class="mt-4 flex flex-col gap-2" @submit.prevent="submitComment">
            <textarea
              v-model="commentText"
              rows="3"
              placeholder="Написать комментарий…"
              class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              :disabled="!commentText.trim() || sending"
              class="cursor-pointer self-end rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {{ sending ? 'Отправляем…' : 'Отправить' }}
            </button>
          </form>
        </div>
      </div>

      <aside class="h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 class="text-sm font-semibold">Управление</h2>

        <p v-if="error" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
        <p v-if="info" class="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{{ info }}</p>

        <div class="mt-4">
          <p class="text-sm text-slate-500">Перевести в статус</p>
          <div v-if="nextStatuses.length" class="mt-2 flex flex-col gap-2">
            <button
              v-for="s in nextStatuses"
              :key="s"
              type="button"
              class="cursor-pointer rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
              @click="changeStatus(s)"
            >
              {{ STATUS_LABELS[s] }}
            </button>
          </div>
          <p v-else class="mt-2 text-xs text-slate-400">
            Переходы из текущего статуса для вашей роли недоступны
          </p>
        </div>

        <label class="mt-4 grid gap-1 text-sm">
          <span class="text-slate-500">Приоритет</span>
          <select
            :value="request.priority"
            class="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm"
            @change="changePriority"
          >
            <option v-for="(label, key) in PRIORITY_LABELS" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>

        <label v-if="canAssign" class="mt-4 grid gap-1 text-sm">
          <span class="text-slate-500">Исполнитель</span>
          <select
            :value="request.assigneeId ?? ''"
            class="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm"
            @change="changeAssignee"
          >
            <option value="">Не назначен</option>
            <option
              v-for="u in staff.filter((s) => s.role !== 'client')"
              :key="u.id"
              :value="u.id"
              :disabled="!u.active"
            >
              {{ u.name }}{{ u.active ? '' : ' (деактивирован)' }}
            </option>
          </select>
        </label>
        <p v-else class="mt-4 text-xs text-slate-400">
          Исполнитель: {{ request.assigneeName ?? 'не назначен' }}
        </p>
      </aside>
    </div>
  </section>
</template>
