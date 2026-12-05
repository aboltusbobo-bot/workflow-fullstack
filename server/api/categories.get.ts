// GET /api/categories — список категорий (для формы создания заявки)

import { defineEventHandler } from 'h3'
import { pool } from '../db/pool'
import { requireUser } from '../auth/session'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const { rows } = await pool.query('SELECT id, name FROM categories ORDER BY name')
  return { categories: rows }
})
