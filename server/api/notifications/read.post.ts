// POST /api/notifications/read — отметить прочитанными.
// Тело: { ids?: number[] } — конкретные id; без ids — все.

import { defineEventHandler } from 'h3'
import { requireUser } from '../../auth/session'
import { markRead } from '../../services/notifications'
import { z } from 'zod'
import { parseBody } from '../../db/helpers'

const schema = z.object({ ids: z.array(z.number().int().positive()).optional() })

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const { ids } = await parseBody(event, schema)
  await markRead(user.id, ids)
  return { ok: true }
})
