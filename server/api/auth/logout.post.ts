// POST /api/auth/logout — выход, удаление сессии

import { defineEventHandler } from 'h3'
import { destroySession } from '../../auth/session'

export default defineEventHandler(async (event) => {
  await destroySession(event)
  return { ok: true }
})
