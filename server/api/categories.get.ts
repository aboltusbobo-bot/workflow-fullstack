// GET /api/categories — список категорий (для формы создания заявки)

import { defineEventHandler } from 'h3'
import { requireUser } from '../auth/session'
import { listCategories } from '../services/dictionaries'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  return { categories: await listCategories() }
})
