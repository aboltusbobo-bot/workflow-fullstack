// GET /api/admin/sla — настройки SLA по приоритетам (только admin)

import { defineEventHandler } from 'h3'
import { requireRole } from '../../auth/session'
import { getSlaSettings } from '../../services/sla'

export default defineEventHandler(async (event) => {
  await requireRole(event, ['admin'])
  return { settings: await getSlaSettings() }
})
