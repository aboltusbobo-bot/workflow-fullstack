// Сервис пользователей: списки по ролям и административные операции.

import { createError } from 'h3'
import { pool } from '../db/pool'
import type { SessionUser, UserListItem } from '#shared/types'
import type { updateUserSchema } from '#shared/utils/validation'
import type { z } from 'zod'

interface UserRow {
  id: number
  email: string
  name: string
  role: UserListItem['role']
  active: boolean
  created_at: Date
}

function rowToUser(r: UserRow): UserListItem {
  return { id: r.id, email: r.email, name: r.name, role: r.role, active: r.active, createdAt: r.created_at.toISOString() }
}

/**
 * Список пользователей.
 * operator/admin: все пользователи (для управления и назначения исполнителей).
 * agent: только активные сотрудники (для справочника исполнителей).
 */
export async function listUsers(user: SessionUser): Promise<UserListItem[]> {
  const staffOnly = user.role === 'agent'
  const { rows } = await pool.query<UserRow>(
    `SELECT id, email, name, role, active, created_at FROM users
     ${staffOnly ? "WHERE active AND role IN ('agent','operator','admin')" : ''}
     ORDER BY name`,
  )
  return rows.map(rowToUser)
}

/**
 * Активация/деактивация и смена роли. Только admin (проверка в хендлере).
 * Деактивированному пользователю гасим все сессии.
 */
export async function updateUser(admin: SessionUser, id: number, input: z.infer<typeof updateUserSchema>): Promise<UserListItem> {
  if (id === admin.id && input.active === false) {
    throw createError({ statusCode: 409, statusMessage: 'Нельзя деактивировать собственную учётную запись' })
  }

  const sets: string[] = []
  const params: unknown[] = []
  if (input.active !== undefined) {
    params.push(input.active)
    sets.push(`active = $${params.length}`)
  }
  if (input.role !== undefined) {
    params.push(input.role)
    sets.push(`role = $${params.length}`)
  }
  params.push(id)
  const { rows } = await pool.query<UserRow>(
    `UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length}
     RETURNING id, email, name, role, active, created_at`,
    params as never[],
  )
  if (!rows[0]) throw createError({ statusCode: 404, statusMessage: 'Пользователь не найден' })

  if (input.active === false) {
    await pool.query('DELETE FROM sessions WHERE user_id = $1', [id])
  }

  return rowToUser(rows[0])
}
