// Сервис авторизации: проверка учётных данных.
// Работа с cookie и сессиями — server/auth/session.ts; здесь бизнес-правила входа.

import { createError } from 'h3'
import { pool } from '../db/pool'
import { verifyPassword } from '../auth/session'
import type { SessionUser } from '#shared/types'

/** Проверить email/пароль и вернуть пользователя сессии или бросить 401/403 */
export async function authenticate(email: string, password: string): Promise<SessionUser> {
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
  return { id: user.id, email: user.email, name: user.name, role: user.role, active: user.active }
}
