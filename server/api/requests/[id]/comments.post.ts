// POST /api/requests/:id/comments — добавить комментарий (только для тех, кто видит заявку)

import { defineEventHandler, getRouterParam, setResponseStatus } from 'h3'
import { pool } from '../../../db/pool'
import { getVisibleRequest, parseBody, rowToComment } from '../../../db/helpers'
import { createCommentSchema } from '#shared/validation'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const { user } = await getVisibleRequest(event, id) // 404, если заявка недоступна
  const input = await parseBody(event, createCommentSchema)

  const { rows } = await pool.query(
    `INSERT INTO comments (request_id, author_id, text) VALUES ($1, $2, $3)
     RETURNING id, request_id, author_id, text, created_at`,
    [id, user.id, input.text],
  )
  setResponseStatus(event, 201)
  return { comment: rowToComment({ ...rows[0], author_name: user.name }) }
})
