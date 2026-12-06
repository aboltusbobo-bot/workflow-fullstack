// Сервис комментариев: чтение и добавление.
// Доступ к комментариям определяется видимостью заявки — проверяется в хендлере
// через getVisibleRequest (домен requests владеет правилами видимости).

import { pool } from '../db/pool'
import { rowToComment } from '../db/helpers'
import type { CommentItem, SessionUser } from '#shared/types'

/** Комментарии заявки по возрастанию времени */
export async function listComments(requestId: number): Promise<CommentItem[]> {
  const { rows } = await pool.query(
    `SELECT c.*, u.name AS author_name
     FROM comments c JOIN users u ON u.id = c.author_id
     WHERE c.request_id = $1 ORDER BY c.created_at ASC`,
    [requestId],
  )
  return rows.map(rowToComment)
}

/** Добавить комментарий от имени пользователя */
export async function addComment(user: SessionUser, requestId: number, text: string): Promise<CommentItem> {
  const { rows } = await pool.query(
    `INSERT INTO comments (request_id, author_id, text) VALUES ($1, $2, $3)
     RETURNING id, request_id, author_id, text, created_at`,
    [requestId, user.id, text],
  )
  return rowToComment({ ...rows[0], author_name: user.name })
}
