// Типы домена уведомлений

export type NotificationType = 'assigned' | 'escalated' | 'sla_approaching'

export interface NotificationItem {
  id: number
  type: NotificationType
  text: string
  /** Заявка, к которой относится уведомление (для перехода) */
  requestId: number | null
  /** ISO-время прочтения; null — непрочитанное */
  readAt: string | null
  createdAt: string
}
