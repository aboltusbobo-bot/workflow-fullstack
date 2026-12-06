// Сервис SLA и административной аналитики.

import { createError } from 'h3'
import { pool } from '../db/pool'
import type { AdminAnalytics, AssigneeWorkload, RequestPriority, SlaSetting, StatusCount } from '#shared/types'
import { slaState } from '#shared/utils/sla'
import { STATUS_LABELS } from '#shared/utils/transitions'

/** Текущие настройки SLA по всем приоритетам */
export async function getSlaSettings(): Promise<SlaSetting[]> {
  const { rows } = await pool.query('SELECT priority, hours FROM sla_settings ORDER BY hours')
  return rows
}

/** Обновить SLA одного приоритета (только admin — проверка в хендлере) */
export async function updateSlaSetting(priority: RequestPriority, hours: number): Promise<SlaSetting> {
  const { rows } = await pool.query(
    'UPDATE sla_settings SET hours = $1 WHERE priority = $2 RETURNING priority, hours',
    [hours, priority],
  )
  if (!rows[0]) throw createError({ statusCode: 404, statusMessage: 'Неизвестный приоритет' })
  return rows[0]
}

/** Аналитика для административного раздела: статусы, SLA, загрузка исполнителей */
export async function getAnalytics(): Promise<AdminAnalytics> {
  // по статусам — включая нулевые, чтобы UI не вычислял пропуски
  const { rows: statusRows } = await pool.query(
    'SELECT status, count(*)::int AS n FROM requests GROUP BY status',
  )
  const counts = new Map<string, number>(statusRows.map((r) => [r.status, r.n]))
  const byStatus: StatusCount[] = (Object.keys(STATUS_LABELS) as StatusCount['status'][]).map((status) => ({
    status,
    count: counts.get(status) ?? 0,
  }))

  // SLA по открытым заявкам — правило расчёта из shared/utils/sla
  const { rows: openRows } = await pool.query(
    `SELECT r.status, r.created_at, s.hours
     FROM requests r JOIN sla_settings s ON s.priority = r.priority
     WHERE r.status NOT IN ('done', 'cancelled')`,
  )
  const now = new Date()
  const states = openRows.map((r) => slaState({ status: r.status, createdAt: r.created_at, slaHours: r.hours, now }))
  const sla = {
    open: states.length,
    ok: states.filter((s) => s === 'ok').length,
    approaching: states.filter((s) => s === 'approaching').length,
    breached: states.filter((s) => s === 'breached').length,
  }

  // загрузка исполнителей: открытые заявки и просрочки по каждому сотруднику
  const { rows: workloadRows } = await pool.query(
    `SELECT u.id, u.name, u.role, r.status, r.created_at, s.hours
     FROM users u
     JOIN requests r ON r.assignee_id = u.id AND r.status NOT IN ('done', 'cancelled')
     LEFT JOIN sla_settings s ON s.priority = r.priority
     WHERE u.active AND u.role IN ('agent', 'operator', 'admin')
     ORDER BY u.name`,
  )
  const workloadMap = new Map<number, AssigneeWorkload>()
  for (const r of workloadRows) {
    let w = workloadMap.get(r.id)
    if (!w) {
      w = { userId: r.id, name: r.name, role: r.role, open: 0, breached: 0 }
      workloadMap.set(r.id, w)
    }
    w.open += 1
    if (slaState({ status: r.status, createdAt: r.created_at, slaHours: r.hours, now }) === 'breached') {
      w.breached += 1
    }
  }

  return { byStatus, sla, workload: [...workloadMap.values()] }
}
