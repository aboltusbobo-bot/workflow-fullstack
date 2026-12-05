// GET /api/customers — список заказчиков (для формы создания заявки)

import { defineEventHandler } from 'h3'
import { pool } from '../db/pool'
import { requireUser } from '../auth/session'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const { rows } = await pool.query('SELECT id, name, company FROM customers ORDER BY name')
  return { customers: rows }
})
