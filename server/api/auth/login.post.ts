// POST /api/auth/login — вход, создание сессии

import { createError, defineEventHandler } from 'h3'
import { pool } from '../../db/pool'
import { createSession, verifyPassword } from '../../auth/session'
import { parseBody } from '../../db/helpers'
import { loginSchema } from '#shared/validation'

export default defineEventHandler(async (event) => {
  const { email, password } = await parseBody(event, loginSchema)

  const { rows } = await pool.query(
    'SELECT id, email, name, role, active, password_hash FROM users WHERE email = $1',
    [email],
  )
  const user = rows[0]
  // одинаковый ответ для «нет пользователя» и «неверный пароль» — не раскрываем, что именно не так
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw createError({ statusCode: 401, statusMessage: 'Неверный email или пароль' })
  }
  if (!user.active) {
    throw createError({ statusCode: 403, statusMessage: 'Учётная запись деактивирована' })
  }

  await createSession(event, user.id)
  return { user: { id: user.id, email: user.email, name: user.name, role: user.role, active: user.active } }
})
