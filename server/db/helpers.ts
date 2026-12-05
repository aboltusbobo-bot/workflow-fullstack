// Мапперы строк PostgreSQL в общие типы и видимость заявок по ролям (server-only)

import type { H3Event } from 'h3'
import { createError, readBody } from 'h3'
import { z } from 'zod'
import { pool } from '../db/pool'
import { requireUser } from '../auth/session'
import type { CommentItem, RequestItem, SessionUser } from '#shared/types'

/** Парсинг и валидация тела запроса по Zod-схеме; при ошибке — 400 с деталями */
export async function parseBody<T>(event: H3Event, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown
  try {
    raw = await readBody(event)
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Некорректное тело запроса' })
  }
  const result = schema.safeParse(raw)
  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Ошибка валидации',
      data: { issues: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) },
    })
  }
  return result.data
}

interface RequestRow {
  id: number
  code: string
  title: string
  description: string
  status: RequestItem['status']
  priority: RequestItem['priority']
  author_id: number
  author_name: string
  assignee_id: number | null
  assignee_name: string | null
  customer_id: number
  customer_name: string
  category_id: number
  category_name: string
  created_at: Date
  updated_at: Date
}

export function rowToRequest(row: RequestRow): RequestItem {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    authorId: row.author_id,
    authorName: row.author_name,
    assigneeId: row.assignee_id,
    assigneeName: row.assignee_name,
    customerId: row.customer_id,
    customerName: row.customer_name,
    categoryId: row.category_id,
    categoryName: row.category_name,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  }
}

export const REQUEST_SELECT = `
  SELECT r.*, a.name AS author_name, u.name AS assignee_name,
         cu.name AS customer_name, ca.name AS category_name
  FROM requests r
  JOIN users a ON a.id = r.author_id
  LEFT JOIN users u ON u.id = r.assignee_id
  JOIN customers cu ON cu.id = r.customer_id
  JOIN categories ca ON ca.id = r.category_id
`

/** WHERE-условие видимости заявок по роли: приватные данные не отдаются неавторизованным */
export function visibilityWhere(user: SessionUser): { clause: string; params: unknown[] } {
  if (user.role === 'admin' || user.role === 'operator') return { clause: 'TRUE', params: [] }
  if (user.role === 'agent') return { clause: 'r.assignee_id = $1', params: [user.id] }
  return { clause: 'r.author_id = $1', params: [user.id] }
}

/**
 * Загрузить заявку и проверить, что текущий пользователь имеет к ней доступ.
 * Чужая заявка возвращает 404 (не раскрываем факт существования).
 */
export async function getVisibleRequest(event: H3Event, id: number) {
  const user = await requireUser(event)
  const { rows } = await pool.query<RequestRow>(`${REQUEST_SELECT} WHERE r.id = $1`, [id])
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

export function rowToComment(row: {
  id: number
  request_id: number
  author_id: number
  author_name: string
  text: string
  created_at: Date
}): CommentItem {
  return {
    id: row.id,
    requestId: row.request_id,
    authorId: row.author_id,
    authorName: row.author_name,
    text: row.text,
    createdAt: row.created_at.toISOString(),
  }
}
