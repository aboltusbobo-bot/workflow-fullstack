// Подключение к PostgreSQL (только для server/, не импортировать в app/)

import pg from 'pg'

const connectionString = process.env.DATABASE_URL
  ?? 'postgres://postgres:postgres@localhost:5432/workflow'

export const pool = new pg.Pool({ connectionString })

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params: unknown[] = []) {
  return pool.query<T>(text, params as never[])
}
