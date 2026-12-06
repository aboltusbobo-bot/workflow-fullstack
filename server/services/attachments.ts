// Сервис вложений: загрузка с проверкой лимитов, список, выдача файла.
// Лимиты — единые с клиентом (shared/utils/attachments).

import { createError } from 'h3'
import { pool } from '../db/pool'
import { rowToAttachment } from '../db/helpers'
import type { AttachmentItem, SessionUser } from '#shared/types'
import { validateAttachment } from '#shared/utils/attachments'

/** Вложения заявки по возрастанию времени */
export async function listAttachments(requestId: number): Promise<AttachmentItem[]> {
  const { rows } = await pool.query(
    `SELECT a.id, a.request_id, a.uploader_id, u.name AS uploader_name,
            a.filename, a.mime, a.size, a.created_at
     FROM attachments a JOIN users u ON u.id = a.uploader_id
     WHERE a.request_id = $1 ORDER BY a.created_at ASC`,
    [requestId],
  )
  return rows.map(rowToAttachment)
}

/**
 * Сохранить вложение. Проверяет лимиты размера, количества и типа —
 * нарушение даёт 400/413 с текстом из shared-правил.
 */
export async function addAttachment(
  user: SessionUser,
  requestId: number,
  file: { filename: string; mime: string; data: Buffer },
): Promise<AttachmentItem> {
  const { rows } = await pool.query(
    'SELECT count(*)::int AS n FROM attachments WHERE request_id = $1',
    [requestId],
  )
  const error = validateAttachment({ size: file.data.length, mime: file.mime }, rows[0].n)
  if (error) {
    throw createError({
      statusCode: error.includes('МБ') ? 413 : 400,
      statusMessage: error,
    })
  }

  const inserted = await pool.query(
    `INSERT INTO attachments (request_id, uploader_id, filename, mime, size, data)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, request_id, uploader_id, filename, mime, size, created_at`,
    [requestId, user.id, file.filename.slice(0, 255), file.mime, file.data.length, file.data],
  )
  return rowToAttachment({ ...inserted.rows[0], uploader_name: user.name })
}

/** Файл для скачивания: метаданные + содержимое */
export async function getAttachmentFile(id: number): Promise<{
  id: number
  request_id: number
  filename: string
  mime: string
  size: number
  data: Buffer
} | null> {
  const { rows } = await pool.query(
    'SELECT id, request_id, filename, mime, size, data FROM attachments WHERE id = $1',
    [id],
  )
  return rows[0] ?? null
}
