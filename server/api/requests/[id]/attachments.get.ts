// GET /api/requests/:id/attachments — список вложений (только для тех, кто видит заявку)

import { defineEventHandler, getRouterParam } from 'h3'
import { getVisibleRequest } from '../../../services/requests'
import { listAttachments } from '../../../services/attachments'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  await getVisibleRequest(event, id) // 404, если заявка недоступна
  return { attachments: await listAttachments(id) }
})
