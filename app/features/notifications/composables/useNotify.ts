// Домен notifications: единый показ уведомлений на страницах.
// Раньше пара «error + info + setTimeout» дублировалась в каждой странице —
// теперь вся оркестрация сообщений живёт здесь.

export function useNotify() {
  const apiError = useApiError()
  const error = ref('')
  const info = ref('')
  let errorTimer: ReturnType<typeof setTimeout> | undefined
  let infoTimer: ReturnType<typeof setTimeout> | undefined

  /** Показать ошибку операции (401 обрабатывается внутри: разлогин + редирект) */
  async function showError(err: unknown) {
    error.value = await apiError.handle(err)
    clearTimeout(errorTimer)
    errorTimer = setTimeout(() => (error.value = ''), 5000)
  }

  /** Показать сообщение об успехе на 3 секунды */
  function showInfo(text: string) {
    info.value = text
    clearTimeout(infoTimer)
    infoTimer = setTimeout(() => (info.value = ''), 3000)
  }

  return { error, info, showError, showInfo }
}
