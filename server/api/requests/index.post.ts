// POST /api/requests — создание заявки (любой авторизованный пользователь)

import { createError, defineEventHandler } from 'h3'
import { pool } from '../../db/pool'
import { requireUser } from '../../auth/session'
import { parseBody, rowToRequest, REQUEST_SELECT } from '../../db/helpers'
import { createRequestSchema } from '#shared/validation'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await parseBody(event, createRequestSchema)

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
  return { request: rowToRequest(created.rows[0]) }
})
