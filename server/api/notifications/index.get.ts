// GET /api/notifications — уведомления текущего пользователя.
// Перед выдачей проверяем приближение SLA по открытым заявкам (идемпотентно).

import { defineEventHandler } from 'h3'
import { requireUser } from '../../auth/session'
import { checkSlaApproaching, listNotifications } from '../../services/notifications'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  await checkSlaApproaching()
  const notifications = await listNotifications(user.id)
  return { notifications, unread: notifications.filter((n) => !n.readAt).length }
})
