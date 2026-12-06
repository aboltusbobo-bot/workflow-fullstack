// POST /api/auth/login — вход, создание сессии. Тонкий адаптер, логика в services/auth.

import { defineEventHandler } from 'h3'
import { createSession } from '../../auth/session'
import { parseBody } from '../../db/helpers'
import { authenticate } from '../../services/auth'
import { loginSchema } from '#shared/utils/validation'

export default defineEventHandler(async (event) => {
  const { email, password } = await parseBody(event, loginSchema)
  const user = await authenticate(email, password)
  await createSession(event, user.id)
  return { user }
})
