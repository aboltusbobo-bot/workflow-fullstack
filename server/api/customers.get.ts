// GET /api/customers — список заказчиков (для формы создания заявки)

import { defineEventHandler } from 'h3'
import { requireUser } from '../auth/session'
import { listCustomers } from '../services/dictionaries'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  return { customers: await listCustomers() }
})
