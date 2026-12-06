// GET /api/attachments/:id — скачивание вложения.
// Доступ определяется видимостью заявки, к которой прикреплён файл.

import { createError, defineEventHandler, getRouterParam, setResponseHeader } from 'h3'
import { getVisibleRequest } from '../../services/requests'
import { getAttachmentFile } from '../../services/attachments'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) throw createError({ statusCode: 400, statusMessage: 'Некорректный id' })

  const file = await getAttachmentFile(id)
  if (!file) throw createError({ statusCode: 404, statusMessage: 'Вложение не найдено' })
  await getVisibleRequest(event, file.request_id) // 404, если заявка недоступна

  setResponseHeader(event, 'Content-Type', file.mime)
  setResponseHeader(event, 'Content-Length', file.size)
  // filename* — для корректной отдачи кириллических имён
  setResponseHeader(
    event,
    'Content-Disposition',
    `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
  )
  return file.data
})
