// POST /api/requests/:id/comments — добавить комментарий (только для тех, кто видит заявку)

import { defineEventHandler, getRouterParam, setResponseStatus } from 'h3'
import { parseBody } from '../../../db/helpers'
import { getVisibleRequest } from '../../../services/requests'
import { addComment } from '../../../services/comments'
import { createCommentSchema } from '#shared/utils/validation'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const { user } = await getVisibleRequest(event, id) // 404, если заявка недоступна
  const input = await parseBody(event, createCommentSchema)

  const comment = await addComment(user, id, input.text)
  setResponseStatus(event, 201)
  return { comment }
})
