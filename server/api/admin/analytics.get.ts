// GET /api/admin/analytics — аналитика по статусам, SLA и загрузке (только admin)

import { defineEventHandler } from 'h3'
import { requireRole } from '../../auth/session'
import { getAnalytics } from '../../services/sla'

export default defineEventHandler(async (event) => {
  await requireRole(event, ['admin'])
  return { analytics: await getAnalytics() }
})
