// GET /api/requests/:id/comments — комментарии (только для тех, кто видит заявку)

import { defineEventHandler, getRouterParam } from 'h3'
import { getVisibleRequest } from '../../../services/requests'
import { listComments } from '../../../services/comments'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  await getVisibleRequest(event, id) // 404, если заявка недоступна
  return { comments: await listComments(id) }
})
