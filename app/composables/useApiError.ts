// Единая классификация ошибок API на клиенте: 401 → разлогин и на /login,
// 409 → сообщение о конфликте, 5xx → «сервер недоступен».
// Чистый классификатор без состояния; показ сообщений — домен notifications (useNotify).

export function useApiError() {
  const auth = useAuthStore()

  /** Вернуть человекочитаемый текст ошибки (с побочными эффектами для 401) */
  async function handle(err: unknown): Promise<string> {
    const e = err as { status?: number; statusCode?: number; data?: { statusMessage?: string } }
    const status = e?.status ?? e?.statusCode

    if (status === 401) {
      auth.user = null
      await navigateTo('/login')
      return 'Сессия истекла — войдите снова'
    }
    if (status === 403) {
      return e?.data?.statusMessage ?? 'Недостаточно прав для этой операции'
    }
    if (status === 409) {
      return e?.data?.statusMessage ?? 'Конфликт: данные были изменены'
    }
    if (status && status >= 500) {
      return 'Сервер недоступен (ошибка 500). Попробуйте позже'
    }
    return e?.data?.statusMessage ?? 'Операция не выполнена'
  }

  return { handle }
}
