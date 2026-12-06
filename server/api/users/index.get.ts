// GET /api/users — список пользователей. Тонкий HTTP-адаптер, логика в services/users.

import { defineEventHandler } from 'h3'
import { requireRole } from '../../auth/session'
import { listUsers } from '../../services/users'

export default defineEventHandler(async (event) => {
  const user = await requireRole(event, ['operator', 'agent', 'admin'])
  return { users: await listUsers(user) }
})
