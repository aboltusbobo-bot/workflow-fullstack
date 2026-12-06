// POST /api/requests — создание заявки. Тонкий HTTP-адаптер, логика в services/requests.

import { defineEventHandler } from 'h3'
import { requireUser } from '../../auth/session'
import { parseBody } from '../../db/helpers'
import { createRequest } from '../../services/requests'
import { createRequestSchema } from '#shared/utils/validation'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await parseBody(event, createRequestSchema)
  return { request: await createRequest(user, input) }
})
