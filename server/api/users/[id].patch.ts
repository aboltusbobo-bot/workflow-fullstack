// PATCH /api/users/:id — активация/деактивация и смена роли. Только admin.
// Agent и operator получат 403 — административные действия им запрещены.

import { createError, defineEventHandler, getRouterParam } from 'h3'
import { requireRole } from '../../auth/session'
import { parseBody } from '../../db/helpers'
import { updateUser } from '../../services/users'
import { updateUserSchema } from '#shared/utils/validation'

export default defineEventHandler(async (event) => {
  const admin = await requireRole(event, ['admin'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) throw createError({ statusCode: 400, statusMessage: 'Некорректный id' })
  const input = await parseBody(event, updateUserSchema)
  return { user: await updateUser(admin, id, input) }
})
