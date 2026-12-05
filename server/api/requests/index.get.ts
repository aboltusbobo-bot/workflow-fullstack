// GET /api/requests — список заявок с учётом видимости по роли
// client: только свои · agent: назначенные ему · operator/admin: все

import { defineEventHandler, getQuery } from 'h3'
import { pool } from '../../db/pool'
import { requireUser } from '../../auth/session'
import { REQUEST_SELECT, rowToRequest, visibilityWhere } from '../../db/helpers'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const { status, q } = getQuery(event)

  const { clause, params } = visibilityWhere(user)
  let sql = `${REQUEST_SELECT} WHERE ${clause}`
  if (typeof status === 'string' && status) {
    params.push(status)
    sql += ` AND r.status = $${params.length}`
  }
  // полнотекстовый поиск по номеру, названию и описанию
  if (typeof q === 'string' && q.trim()) {
    params.push(`%${q.trim()}%`)
    sql += ` AND (r.title ILIKE $${params.length} OR r.code ILIKE $${params.length} OR r.description ILIKE $${params.length})`
  }
  sql += ' ORDER BY r.created_at DESC'

  const { rows } = await pool.query(sql, params as never[])
  return { requests: rows.map(rowToRequest) }
})
