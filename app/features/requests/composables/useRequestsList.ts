// Домен requests: оркестрация списка заявок и формы создания.
// Страница app/pages/app/index.vue — только разметка; вся логика здесь.

import type { RequestItem, RequestStatus } from '#shared/types'

export function useRequestsList() {
  const route = useRoute()
  const router = useRouter()
  const notify = useNotify()
  const dictionaries = useDictionaries()

  // Фильтры и поиск — URL state: переживают обновление страницы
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
  // медленного запроса не перезапишет результат более нового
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
      await notify.showError(err)
    } finally {
      loading.value = false
    }
  }

  watch(filters, reload)
  onMounted(reload)

  // --- создание заявки ---
  const creating = ref(false)

  // Esc закрывает модалку создания независимо от фокуса
  function onCreateKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') creating.value = false
  }
  if (import.meta.client) {
    watch(creating, (open) => {
      if (open) window.addEventListener('keydown', onCreateKeydown)
      else window.removeEventListener('keydown', onCreateKeydown)
    })
  }
  const form = ref({ title: '', description: '', priority: 'medium', customerId: 0, categoryId: 0 })
  const formError = ref('')

  // Защита от двойной отправки формы создания
  const createFlight = useSingleFlight(async () => {
    return await $fetch('/api/requests', { method: 'POST', body: form.value })
  })

  // Справочники грузим ДО открытия модалки — иначе можно отправить форму
  // с customerId/categoryId = 0, пока options ещё не подгружены
  async function openCreate() {
    formError.value = ''
    await dictionaries.load()
    form.value.customerId = dictionaries.customers.value[0]?.id ?? 0
    form.value.categoryId = dictionaries.categories.value[0]?.id ?? 0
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

  return {
    filters,
    searchInput,
    setFilter,
    onSearchInput,
    requests,
    loading,
    reload,
    creating,
    form,
    formError,
    createPending: createFlight.pending,
    openCreate,
    submitCreate,
    customers: dictionaries.customers,
    categories: dictionaries.categories,
  }
}
