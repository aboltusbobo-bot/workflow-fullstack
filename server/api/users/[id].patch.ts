// PATCH /api/users/:id — активация/деактивация и смена роли. Только admin.
// Agent и operator получат 403 — административные действия им запрещены.

import { createError, defineEventHandler, getRouterParam } from 'h3'
import { pool } from '../../db/pool'
import { requireRole } from '../../auth/session'
import { parseBody } from '../../db/helpers'
import { updateUserSchema } from '#shared/validation'

export default defineEventHandler(async (event) => {
  const admin = await requireRole(event, ['admin'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) throw createError({ statusCode: 400, statusMessage: 'Некорректный id' })
  const input = await parseBody(event, updateUserSchema)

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
  const { rows } = await pool.query(
    `UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length}
     RETURNING id, email, name, role, active, created_at`,
    params as never[],
  )
  if (!rows[0]) throw createError({ statusCode: 404, statusMessage: 'Пользователь не найден' })

  // деактивированному пользователю гасим все сессии
  if (input.active === false) {
    await pool.query('DELETE FROM sessions WHERE user_id = $1', [id])
  }

  const r = rows[0]
  return {
    user: { id: r.id, email: r.email, name: r.name, role: r.role, active: r.active, createdAt: r.created_at.toISOString() },
  }
})
