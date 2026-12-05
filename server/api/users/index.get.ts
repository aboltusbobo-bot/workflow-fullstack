// GET /api/users — список пользователей.
// operator/admin: все пользователи (для управления и назначения исполнителей).
// agent: только активные сотрудники (для справочника исполнителей).

import { defineEventHandler } from 'h3'
import { pool } from '../../db/pool'
import { requireRole } from '../../auth/session'

export default defineEventHandler(async (event) => {
  const user = await requireRole(event, ['operator', 'agent', 'admin'])
  const staffOnly = user.role === 'agent'
  const { rows } = await pool.query(
    `SELECT id, email, name, role, active, created_at FROM users
     ${staffOnly ? "WHERE active AND role IN ('agent','operator','admin')" : ''}
     ORDER BY name`,
  )
  return {
    users: rows.map((r) => ({
      id: r.id,
      email: r.email,
      name: r.name,
      role: r.role,
      active: r.active,
      createdAt: r.created_at.toISOString(),
    })),
  }
})
