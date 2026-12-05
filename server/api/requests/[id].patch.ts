// PATCH /api/requests/:id — изменение заявки.
// Сервер сам проверяет права на каждое поле, независимо от того, что показывает UI:
//  - текст/приоритет: автор заявки или operator/admin
//  - статус: только по правилам переходов из shared/transitions.ts
//  - исполнитель: только operator/admin; нельзя назначить деактивированного пользователя

import { createError, defineEventHandler, getRouterParam } from 'h3'
import { pool } from '../../db/pool'
import { getVisibleRequest, parseBody, REQUEST_SELECT, rowToRequest } from '../../db/helpers'
import { updateRequestSchema } from '#shared/validation'
import { canTransition } from '#shared/transitions'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const { user, request } = await getVisibleRequest(event, id)
  const input = await parseBody(event, updateRequestSchema)

  const isOperator = user.role === 'operator' || user.role === 'admin'
  const isAuthor = request.authorId === user.id

  // --- права на каждое поле ---
  if ((input.title !== undefined || input.description !== undefined || input.priority !== undefined) && !isOperator && !isAuthor) {
    throw createError({ statusCode: 403, statusMessage: 'Изменять заявку может автор или оператор' })
  }

  if (input.assigneeId !== undefined) {
    if (!isOperator) {
      throw createError({ statusCode: 403, statusMessage: 'Назначать исполнителя могут только оператор и администратор' })
    }
    if (input.assigneeId !== null) {
      const { rows } = await pool.query(
        "SELECT id, active, role FROM users WHERE id = $1",
        [input.assigneeId],
      )
      const target = rows[0]
      if (!target) throw createError({ statusCode: 400, statusMessage: 'Пользователь не найден' })
      if (!target.active) {
        throw createError({ statusCode: 409, statusMessage: 'Нельзя назначить деактивированного пользователя исполнителем' })
      }
      if (target.role === 'client') {
        throw createError({ statusCode: 400, statusMessage: 'Исполнителем можно назначить только сотрудника (agent/operator/admin)' })
      }
    }
  }

  if (input.status !== undefined) {
    const allowed = canTransition(request.status, input.status, {
      role: user.role,
      userId: user.id,
      assigneeId: request.assigneeId,
      authorId: request.authorId,
    })
    if (!allowed) {
      throw createError({
        statusCode: 409,
        statusMessage: `Переход «${request.status} → ${input.status}» не разрешён для вашей роли`,
      })
    }
  }

  // --- применяем изменения ---
  const sets: string[] = ['updated_at = now()']
  const params: unknown[] = []
  const add = (column: string, value: unknown) => {
    params.push(value)
    sets.push(`${column} = $${params.length}`)
  }
  if (input.title !== undefined) add('title', input.title)
  if (input.description !== undefined) add('description', input.description)
  if (input.priority !== undefined) add('priority', input.priority)
  if (input.status !== undefined) add('status', input.status)
  if (input.assigneeId !== undefined) add('assignee_id', input.assigneeId)

  params.push(id)
  await pool.query(`UPDATE requests SET ${sets.join(', ')} WHERE id = $${params.length}`, params as never[])

  const updated = await pool.query(`${REQUEST_SELECT} WHERE r.id = $1`, [id])
  return { request: rowToRequest(updated.rows[0]) }
})
