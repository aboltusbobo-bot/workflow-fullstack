// Единая обработка ошибок API на клиенте: 401 → разлогин и на /login,
// 409 → сообщение о конфликте, 5xx → «сервер недоступен».

export function useApiError() {
  const auth = useAuthStore()
  const message = ref('')

  async function handle(err: unknown): Promise<string> {
    const e = err as { status?: number; statusCode?: number; data?: { statusMessage?: string } }
    const status = e?.status ?? e?.statusCode
    let text: string

    if (status === 401) {
      text = 'Сессия истекла — войдите снова'
      auth.user = null
      await navigateTo('/login')
    } else if (status === 403) {
      text = e?.data?.statusMessage ?? 'Недостаточно прав для этой операции'
    } else if (status === 409) {
      text = e?.data?.statusMessage ?? 'Конфликт: данные были изменены'
    } else if (status && status >= 500) {
      text = 'Сервер недоступен (ошибка 500). Попробуйте позже'
    } else {
      text = e?.data?.statusMessage ?? 'Операция не выполнена'
    }

    message.value = text
    setTimeout(() => (message.value = ''), 5000)
    return text
  }

  return { message, handle }
}
