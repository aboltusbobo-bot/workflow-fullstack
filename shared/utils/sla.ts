// Правила SLA: состояние заявки относительно дедлайна.
// Чистый модуль без Vue/Nitro — покрыт юнит-тестами.

import type { SlaState } from '../types/sla'

/** Доля времени до дедлайна, после которой SLA считается «приближающимся» */
export const SLA_APPROACH_THRESHOLD = 0.8

/** Закрытые статусы: SLA по ним больше не тикает */
const CLOSED_STATUSES = new Set(['done', 'cancelled'])

/** Дедлайн SLA: момент создания + часы SLA приоритета */
export function computeSlaDueAt(createdAt: string | Date, hours: number): Date {
  return new Date(new Date(createdAt).getTime() + hours * 3600 * 1000)
}

/**
 * Состояние SLA заявки.
 * breached — дедлайн прошёл; approaching — прошло ≥80% времени до дедлайна;
 * ok — остальное. По закрытым заявкам всегда ok (SLA перестал тикать).
 */
export function slaState(input: {
  status: string
  createdAt: string | Date
  slaHours: number | null
  now?: Date
}): SlaState {
  if (input.slaHours == null || CLOSED_STATUSES.has(input.status)) return 'ok'
  const now = input.now ?? new Date()
  const created = new Date(input.createdAt).getTime()
  const due = created + input.slaHours * 3600 * 1000
  const t = now.getTime()
  if (t >= due) return 'breached'
  if (t - created >= (due - created) * SLA_APPROACH_THRESHOLD) return 'approaching'
  return 'ok'
}
