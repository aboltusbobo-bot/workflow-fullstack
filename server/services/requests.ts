// Сервис заявок: вся бизнес-логика домена requests.
// Права на поля, переходы статусов, видимость по ролям — только здесь,
// API-хендлеры остаются тонкими HTTP-адаптерами.
// Изолирует слой API от слоя данных: хендлеры не знают SQL.

import type { H3Event } from 'h3'
import { createError } from 'h3'
import { pool } from '../db/pool'
import { REQUEST_SELECT, rowToRequest, visibilityWhere } from '../db/helpers'
import { requireUser } from '../auth/session'
import { notifyMany } from './notifications'
import type { RequestItem, SessionUser } from '#shared/types'
import { canTransition } from '#shared/utils/transitions'
import type { createRequestSchema, updateRequestSchema } from '#shared/utils/validation'
import type { z } from 'zod'

/** Список заявок с учётом видимости по роли + фильтры статуса и поиска */
export async function listRequests(user: SessionUser, query: { status?: unknown; q?: unknown }): Promise<RequestItem[]> {
  const { status, q } = query
  const { clause, params } = visibilityWhere(user)
  let sql = `${REQUEST_SELECT} WHERE ${clause}`
  if (typeof status === 'string' && status) {
    params.push(status)
    sql += ` AND r.status = $${params.length}`
  }
  // полнотекстовый поиск по номеру, названию и описанию
  if (typeof q === 'string' && q.trim()) {
    params.push(`%${q.trim()}%`)
    sql += ` AND (r.title ILIKE $${params.length} OR r.code ILIKE $${params.length} OR r.description ILIKE $${params.length})`
  }
  sql += ' ORDER BY r.created_at DESC'
  const { rows } = await pool.query(sql, params as never[])
  return rows.map(rowToRequest)
}

/**
 * Загрузить заявку и проверить, что текущий пользователь имеет к ней доступ.
 * Чужая заявка возвращает 404 (не раскрываем факт существования).
 */
export async function getVisibleRequest(event: H3Event, id: number) {
  const user = await requireUser(event)
  const { rows } = await pool.query(`${REQUEST_SELECT} WHERE r.id = $1`, [id])
  const row = rows[0]
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Заявка не найдена' })
  const visible =
    user.role === 'admin' ||
    user.role === 'operator' ||
    row.author_id === user.id ||
    row.assignee_id === user.id
  if (!visible) throw createError({ statusCode: 404, statusMessage: 'Заявка не найдена' })
  return { user, request: rowToRequest(row) }
}

/** Создание заявки (любой авторизованный пользователь) */
export async function createRequest(user: SessionUser, input: z.infer<typeof createRequestSchema>): Promise<RequestItem> {
  // проверяем существование связанных сущностей
  const customer = await pool.query('SELECT id FROM customers WHERE id = $1', [input.customerId])
  if (!customer.rows[0]) throw createError({ statusCode: 400, statusMessage: 'Заказчик не найден' })
  const category = await pool.query('SELECT id FROM categories WHERE id = $1', [input.categoryId])
  if (!category.rows[0]) throw createError({ statusCode: 400, statusMessage: 'Категория не найдена' })

  const { rows: seq } = await pool.query<{ next: string }>(
    "SELECT nextval('requests_id_seq') AS next",
  )
  const code = `WF-${1000 + Number(seq[0]!.next)}`

  const { rows } = await pool.query(
    `INSERT INTO requests (code, title, description, priority, author_id, customer_id, category_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [code, input.title, input.description, input.priority, user.id, input.customerId, input.categoryId],
  )

  const created = await pool.query(`${REQUEST_SELECT} WHERE r.id = $1`, [rows[0].id])
  return rowToRequest(created.rows[0])
}

/**
 * Изменение заявки. Права на каждое поле проверяются сервером,
 * независимо от того, что показывает UI:
 *  - текст/приоритет: автор заявки или operator/admin
 *  - статус: только по правилам переходов из shared/utils/transitions.ts
 *  - исполнитель: только operator/admin; нельзя назначить деактивированного
 */
export async function updateRequest(user: SessionUser, request: RequestItem, input: z.infer<typeof updateRequestSchema>): Promise<RequestItem> {
  const isOperator = user.role === 'operator' || user.role === 'admin'
  const isAuthor = request.authorId === user.id

  // --- права на каждое поле ---
  if ((input.title !== undefined || input.description !== undefined || input.priority !== undefined) && !isOperator && !isAuthor) {
    throw createError({ statusCode: 403, statusMessage: 'Изменять заявку может автор или оператор' })
  }

  if (input.assigneeId !== undefined) {
    if (!isOperator) {
      throw createError({ statusCode: 403, statusMessage: 'Назначать исполнителя могут только оператор и администратор' })
    }
    if (input.assigneeId !== null) {
      const { rows } = await pool.query(
        'SELECT id, active, role FROM users WHERE id = $1',
        [input.assigneeId],
      )
      const target = rows[0]
      if (!target) throw createError({ statusCode: 400, statusMessage: 'Пользователь не найден' })
      if (!target.active) {
        throw createError({ statusCode: 409, statusMessage: 'Нельзя назначить деактивированного пользователя исполнителем' })
      }
      if (target.role === 'client') {
        throw createError({ statusCode: 400, statusMessage: 'Исполнителем можно назначить только сотрудника (agent/operator/admin)' })
      }
    }
  }

  if (input.status !== undefined) {
    const allowed = canTransition(request.status, input.status, {
      role: user.role,
      userId: user.id,
      assigneeId: request.assigneeId,
      authorId: request.authorId,
    })
    if (!allowed) {
      throw createError({
        statusCode: 409,
        statusMessage: `Переход «${request.status} → ${input.status}» не разрешён для вашей роли`,
      })
    }
  }

  // --- применяем изменения ---
  const sets: string[] = ['updated_at = now()']
  const params: unknown[] = []
  const add = (column: string, value: unknown) => {
    params.push(value)
    sets.push(`${column} = $${params.length}`)
  }
  if (input.title !== undefined) add('title', input.title)
  if (input.description !== undefined) add('description', input.description)
  if (input.priority !== undefined) add('priority', input.priority)
  if (input.status !== undefined) add('status', input.status)
  if (input.assigneeId !== undefined) add('assignee_id', input.assigneeId)
  // эскалация: фиксируем обязательную причину (наличие гарантирует схема) и время
  if (input.status === 'escalated' && input.escalationReason) {
    add('escalation_reason', input.escalationReason)
    sets.push('escalated_at = now()')
  }

  params.push(request.id)
  await pool.query(`UPDATE requests SET ${sets.join(', ')} WHERE id = $${params.length}`, params as never[])

  // --- уведомления о событиях (после успешного изменения) ---
  if (input.assigneeId !== undefined && input.assigneeId !== null && input.assigneeId !== request.assigneeId) {
    await notifyMany([input.assigneeId], {
      requestId: request.id,
      type: 'assigned',
      text: `Вам назначена заявка ${request.code} «${request.title}»`,
    })
  }
  if (input.status === 'escalated') {
    await notifyMany(
      [request.authorId, request.assigneeId].filter((id): id is number => id !== null && id !== user.id),
      {
        requestId: request.id,
        type: 'escalated',
        text: `Заявка ${request.code} эскалирована: ${input.escalationReason}`,
      },
    )
  }

  const updated = await pool.query(`${REQUEST_SELECT} WHERE r.id = $1`, [request.id])
  return rowToRequest(updated.rows[0])
}
