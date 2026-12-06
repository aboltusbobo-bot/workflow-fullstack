// POST /api/requests/:id/attachments — загрузить вложение (multipart/form-data, поле file).
// Лимиты размера, количества и типа проверяет сервис по shared-правилам.

import { createError, defineEventHandler, getRouterParam, readMultipartFormData, setResponseStatus } from 'h3'
import { getVisibleRequest } from '../../../services/requests'
import { addAttachment } from '../../../services/attachments'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const { user } = await getVisibleRequest(event, id) // 404, если заявка недоступна

  const form = await readMultipartFormData(event)
  const file = form?.find((f) => f.name === 'file' && f.filename)
  if (!file?.data) {
    throw createError({ statusCode: 400, statusMessage: 'Файл не передан (поле file)' })
  }

  const attachment = await addAttachment(user, id, {
    filename: file.filename!,
    mime: file.type ?? 'application/octet-stream',
    data: file.data,
  })
  setResponseStatus(event, 201)
  return { attachment }
})
