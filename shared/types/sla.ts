// Типы домена SLA и административной аналитики

import type { RequestPriority, RequestStatus } from './request'

export interface SlaSetting {
  priority: RequestPriority
  /** Срок реагирования/решения в часах */
  hours: number
}

export type SlaState = 'ok' | 'approaching' | 'breached'

export interface StatusCount {
  status: RequestStatus
  count: number
}

export interface AssigneeWorkload {
  userId: number
  name: string
  role: string
  /** Открытые заявки в работе исполнителя */
  open: number
  /** Из них просрочены по SLA */
  breached: number
}

export interface AdminAnalytics {
  /** Количество заявок по статусам (все статусы, включая нулевые) */
  byStatus: StatusCount[]
  /** Сводка SLA по открытым заявкам */
  sla: {
    open: number
    ok: number
    approaching: number
    breached: number
  }
  /** Загрузка исполнителей (agent/operator/admin) */
  workload: AssigneeWorkload[]
}
