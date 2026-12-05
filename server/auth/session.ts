// Сессии и проверки прав (только для server/, не импортировать в app/)

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import { createError, getCookie, setCookie, deleteCookie } from 'h3'
import { pool } from '../db/pool'
import type { Role, SessionUser } from '#shared/types'

const COOKIE_NAME = 'wf_session'
const SESSION_TTL_MS = 7 * 24 * 3600 * 1000 // 7 дней

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const candidate = scryptSync(password, salt, 64)
  const expected = Buffer.from(hash, 'hex')
  return candidate.length === expected.length && timingSafeEqual(candidate, expected)
}

export async function createSession(event: H3Event, userId: number) {
  const token = randomBytes(32).toString('hex')
  await pool.query(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, now() + $3::interval)',
    [token, userId, `${SESSION_TTL_MS} milliseconds`],
  )
  setCookie(event, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  })
}

export async function destroySession(event: H3Event) {
  const token = getCookie(event, COOKIE_NAME)
  if (token) await pool.query('DELETE FROM sessions WHERE token = $1', [token])
  deleteCookie(event, COOKIE_NAME, { path: '/' })
}

/** Текущий пользователь по сессионной cookie или null */
export async function getSessionUser(event: H3Event): Promise<SessionUser | null> {
  const token = getCookie(event, COOKIE_NAME)
  if (!token) return null
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.name, u.role, u.active
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND s.expires_at > now()`,
    [token],
  )
  const user = rows[0] as SessionUser | undefined
  if (!user || !user.active) return null
  return user
}

/** 401, если пользователь не авторизован или деактивирован */
export async function requireUser(event: H3Event): Promise<SessionUser> {
  const user = await getSessionUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Требуется авторизация' })
  return user
}

/** 403, если роль пользователя не входит в разрешённые */
export async function requireRole(event: H3Event, roles: Role[]): Promise<SessionUser> {
  const user = await requireUser(event)
  if (!roles.includes(user.role)) {
    throw createError({ statusCode: 403, statusMessage: 'Недостаточно прав для этой операции' })
  }
  return user
}
