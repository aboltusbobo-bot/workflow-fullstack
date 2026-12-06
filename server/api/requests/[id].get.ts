// GET /api/requests/:id — заявка с проверкой доступа (чужая → 404)

import { defineEventHandler, getRouterParam } from 'h3'
import { getVisibleRequest } from '../../services/requests'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) return { request: null }
  const { request } = await getVisibleRequest(event, id)
  return { request }
})
