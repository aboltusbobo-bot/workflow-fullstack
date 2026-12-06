// GET /api/requests — список заявок. Тонкий HTTP-адаптер, логика в services/requests.

import { defineEventHandler, getQuery } from 'h3'
import { requireUser } from '../../auth/session'
import { listRequests } from '../../services/requests'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const { status, q } = getQuery(event)
  return { requests: await listRequests(user, { status, q }) }
})
