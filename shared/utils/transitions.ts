// Общие константы и бизнес-правила переходов статусов.
// Используется сервером для проверки прав и клиентом для отображения доступных действий.

import type { RequestStatus, Role } from '../types'

export const ROLES: Role[] = ['client', 'operator', 'agent', 'admin']

export const ROLE_LABELS: Record<Role, string> = {
  client: 'Клиент',
  operator: 'Оператор',
  agent: 'Агент',
  admin: 'Администратор',
}

export const STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'Новая',
  in_progress: 'В работе',
  review: 'На проверке',
  done: 'Выполнена',
  cancelled: 'Отменена',
  escalated: 'Эскалирована',
}

export const PRIORITY_LABELS = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
  critical: 'Критический',
} as const

interface TransitionRule {
  to: RequestStatus
  /** Роли, которым разрешён переход */
  roles: Role[]
  /** Переход разрешён только исполнителю заявки */
  onlyAssignee?: boolean
  /** Переход разрешён только автору заявки */
  onlyAuthor?: boolean
}

/** Правила переходов статусов: из какого статуса куда и кто может переводить */
export const TRANSITIONS: Record<RequestStatus, TransitionRule[]> = {
  new: [
    { to: 'in_progress', roles: ['operator', 'admin'] },
    { to: 'cancelled', roles: ['client', 'operator', 'admin'], onlyAuthor: true },
    // эскалация требует обязательной причины — проверяется схемой и сервисом
    { to: 'escalated', roles: ['operator', 'admin'] },
  ],
  in_progress: [
    { to: 'review', roles: ['agent', 'operator', 'admin'], onlyAssignee: true },
    { to: 'cancelled', roles: ['operator', 'admin'] },
    { to: 'escalated', roles: ['agent', 'operator', 'admin'], onlyAssignee: true },
  ],
  review: [
    { to: 'done', roles: ['operator', 'admin'] },
    { to: 'in_progress', roles: ['operator', 'admin'] },
    { to: 'cancelled', roles: ['operator', 'admin'] },
    { to: 'escalated', roles: ['operator', 'admin'] },
  ],
  escalated: [
    // эскалированную заявку возвращает в работу или закрывает только оператор/админ
    { to: 'in_progress', roles: ['operator', 'admin'] },
    { to: 'cancelled', roles: ['operator', 'admin'] },
  ],
  done: [],
  cancelled: [],
}

export interface TransitionContext {
  role: Role
  userId: number
  assigneeId: number | null
  authorId: number
}

/** Переход из статуса from в статус to разрешён данному пользователю? */
export function canTransition(from: RequestStatus, to: RequestStatus, ctx: TransitionContext): boolean {
  const rules = TRANSITIONS[from] ?? []
  return rules.some((rule) => {
    if (rule.to !== to) return false
    if (!rule.roles.includes(ctx.role)) return false
    if (rule.onlyAssignee && ctx.assigneeId !== ctx.userId && ctx.role !== 'operator' && ctx.role !== 'admin') return false
    if (rule.onlyAuthor && ctx.role === 'client' && ctx.authorId !== ctx.userId) return false
    return true
  })
}

/** Список доступных пользователю целевых статусов (для UI) */
export function allowedTransitions(from: RequestStatus, ctx: TransitionContext): RequestStatus[] {
  const rules = TRANSITIONS[from] ?? []
  return rules
    .filter((rule) => {
      if (!rule.roles.includes(ctx.role)) return false
      if (rule.onlyAssignee && ctx.assigneeId !== ctx.userId && ctx.role !== 'operator' && ctx.role !== 'admin') return false
      if (rule.onlyAuthor && ctx.role === 'client' && ctx.authorId !== ctx.userId) return false
      return true
    })
    .map((rule) => rule.to)
}
