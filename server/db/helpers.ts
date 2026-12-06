// Слой доступа к данным (server-only): SQL-фрагменты и мапперы строк PostgreSQL
// в общие типы. Бизнес-правила здесь не живут — они в server/services/.

import type { H3Event } from 'h3'
import { createError, readBody } from 'h3'
import { z } from 'zod'
import type { AttachmentItem, CommentItem, NotificationItem, RequestItem, SessionUser } from '#shared/types'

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
  escalation_reason: string | null
  escalated_at: Date | null
  sla_due_at: Date | null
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
    escalationReason: row.escalation_reason,
    escalatedAt: row.escalated_at?.toISOString() ?? null,
    slaDueAt: row.sla_due_at?.toISOString() ?? null,
  }
}

export const REQUEST_SELECT = `
  SELECT r.*, a.name AS author_name, u.name AS assignee_name,
         cu.name AS customer_name, ca.name AS category_name,
         (r.created_at + make_interval(hours => s.hours)) AS sla_due_at
  FROM requests r
  JOIN users a ON a.id = r.author_id
  LEFT JOIN users u ON u.id = r.assignee_id
  JOIN customers cu ON cu.id = r.customer_id
  JOIN categories ca ON ca.id = r.category_id
  LEFT JOIN sla_settings s ON s.priority = r.priority
`

/** WHERE-условие видимости заявок по роли: приватные данные не отдаются неавторизованным */
export function visibilityWhere(user: SessionUser): { clause: string; params: unknown[] } {
  if (user.role === 'admin' || user.role === 'operator') return { clause: 'TRUE', params: [] }
  if (user.role === 'agent') return { clause: 'r.assignee_id = $1', params: [user.id] }
  return { clause: 'r.author_id = $1', params: [user.id] }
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


export function rowToNotification(row: {
  id: number
  user_id: number
  request_id: number | null
  type: NotificationItem['type']
  text: string
  read_at: Date | null
  created_at: Date
}): NotificationItem {
  return {
    id: row.id,
    type: row.type,
    text: row.text,
    requestId: row.request_id,
    readAt: row.read_at?.toISOString() ?? null,
    createdAt: row.created_at.toISOString(),
  }
}

export function rowToAttachment(row: {
  id: number
  request_id: number
  uploader_id: number
  uploader_name?: string
  filename: string
  mime: string
  size: number
  created_at: Date
}): AttachmentItem {
  return {
    id: row.id,
    requestId: row.request_id,
    uploaderId: row.uploader_id,
    uploaderName: row.uploader_name,
    filename: row.filename,
    mime: row.mime,
    size: row.size,
    createdAt: row.created_at.toISOString(),
  }
}
