// Сервис уведомлений: создание событийных (назначение, эскалация) и
// SLA-уведомлений, чтение и отметка о прочтении.

import { pool } from '../db/pool'
import { rowToNotification } from '../db/helpers'
import type { NotificationItem, NotificationType } from '#shared/types'
import { SLA_APPROACH_THRESHOLD } from '#shared/utils/sla'

/** Создать уведомление пользователю. SLA-уведомления идемпотентны (unique-индекс). */
export async function createNotification(input: {
  userId: number
  requestId: number | null
  type: NotificationType
  text: string
}): Promise<void> {
  await pool.query(
    `INSERT INTO notifications (user_id, request_id, type, text) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, request_id, type) WHERE type = 'sla_approaching' DO NOTHING`,
    [input.userId, input.requestId, input.type, input.text],
  )
}

/** Создать уведомления сразу нескольким пользователям */
export async function notifyMany(userIds: number[], input: { requestId: number; type: NotificationType; text: string }) {
  for (const userId of new Set(userIds)) {
    await createNotification({ userId, ...input })
  }
}

/** Уведомления пользователя, новые сверху */
export async function listNotifications(userId: number): Promise<NotificationItem[]> {
  const { rows } = await pool.query(
    `SELECT * FROM notifications WHERE user_id = $1
     ORDER BY created_at DESC, id DESC LIMIT 100`,
    [userId],
  )
  return rows.map(rowToNotification)
}

/** Отметить прочитанными: конкретные id или все */
export async function markRead(userId: number, ids?: number[]): Promise<void> {
  if (ids?.length) {
    await pool.query(
      'UPDATE notifications SET read_at = now() WHERE user_id = $1 AND id = ANY($2) AND read_at IS NULL',
      [userId, ids],
    )
  } else {
    await pool.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [userId])
  }
}

/**
 * Проверить открытые заявки с приближающимся SLA (≥80% времени вышло,
 * дедлайн ещё не наступил) и создать уведомления исполнителям
 * (или автору, если исполнитель не назначен). Идемпотентно.
 */
export async function checkSlaApproaching(): Promise<number> {
  const { rows } = await pool.query(
    `SELECT r.id, r.code, r.title, r.author_id, r.assignee_id
     FROM requests r
     JOIN sla_settings s ON s.priority = r.priority
     WHERE r.status NOT IN ('done', 'cancelled')
       AND now() < r.created_at + make_interval(hours => s.hours)
       AND now() >= r.created_at + make_interval(secs => s.hours * 3600 * ${SLA_APPROACH_THRESHOLD})`,
  )
  for (const r of rows) {
    await createNotification({
      userId: r.assignee_id ?? r.author_id,
      requestId: r.id,
      type: 'sla_approaching',
      text: `Приближается дедлайн SLA по заявке ${r.code} «${r.title}»`,
    })
  }
  return rows.length
}
