// GET /api/auth/session — текущая сессия пользователя

import { defineEventHandler } from 'h3'
import { getSessionUser } from '../../auth/session'

export default defineEventHandler(async (event) => {
  const user = await getSessionUser(event)
  return { user }
})
