// PATCH /api/admin/sla — изменить SLA приоритета (только admin)

import { defineEventHandler } from 'h3'
import { requireRole } from '../../auth/session'
import { parseBody } from '../../db/helpers'
import { updateSlaSetting } from '../../services/sla'
import { updateSlaSchema } from '#shared/utils/validation'

export default defineEventHandler(async (event) => {
  await requireRole(event, ['admin'])
  const input = await parseBody(event, updateSlaSchema)
  return { setting: await updateSlaSetting(input.priority, input.hours) }
})
