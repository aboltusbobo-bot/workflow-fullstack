// Домен notifications: список уведомлений пользователя и непрочитанный счётчик.
// Обновление по таймеру и при смене страницы (layout вызывает refresh).

import type { NotificationItem } from '#shared/types'

export function useNotifications() {
  const items = ref<NotificationItem[]>([])
  const unread = ref(0)

  async function refresh() {
    try {
      const res = await $fetch<{ notifications: NotificationItem[]; unread: number }>('/api/notifications')
      items.value = res.notifications
      unread.value = res.unread
    } catch {
      // нет сессии или сервер недоступен — колокол просто не показываем
    }
  }

  async function markAllRead() {
    await $fetch('/api/notifications/read', { method: 'POST', body: {} })
    await refresh()
  }

  // периодическое обновление счётчика, пока пользователь в кабинете
  let timer: ReturnType<typeof setInterval> | undefined
  function startPolling(ms = 60_000) {
    stopPolling()
    timer = setInterval(refresh, ms)
  }
  function stopPolling() {
    clearInterval(timer)
    timer = undefined
  }

  return { items, unread, refresh, markAllRead, startPolling, stopPolling }
}
