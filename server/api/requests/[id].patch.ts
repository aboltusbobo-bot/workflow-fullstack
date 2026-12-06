// PATCH /api/requests/:id — изменение заявки.
// Тонкий HTTP-адаптер: права на поля и переходы статусов проверяет services/requests.

import { defineEventHandler, getRouterParam } from 'h3'
import { parseBody } from '../../db/helpers'
import { getVisibleRequest, updateRequest } from '../../services/requests'
import { updateRequestSchema } from '#shared/utils/validation'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const { user, request } = await getVisibleRequest(event, id)
  const input = await parseBody(event, updateRequestSchema)
  return { request: await updateRequest(user, request, input) }
})
