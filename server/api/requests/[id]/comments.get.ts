// GET /api/requests/:id/comments — комментарии (только для тех, кто видит заявку)

import { defineEventHandler, getRouterParam } from 'h3'
import { pool } from '../../../db/pool'
import { getVisibleRequest, rowToComment } from '../../../db/helpers'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  await getVisibleRequest(event, id) // 404, если заявка недоступна

  const { rows } = await pool.query(
    `SELECT c.*, u.name AS author_name
     FROM comments c JOIN users u ON u.id = c.author_id
     WHERE c.request_id = $1 ORDER BY c.created_at ASC`,
    [id],
  )
  return { comments: rows.map(rowToComment) }
})
