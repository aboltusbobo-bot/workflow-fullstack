// Применяет schema.sql и заполняет базу seed-данными для локальной разработки.
// Запуск: DATABASE_URL=... node scripts/seed.mjs

import { readFileSync } from 'node:fs'
import { scryptSync, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import pg from 'pg'

const here = dirname(fileURLToPath(import.meta.url))
const connectionString = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/workflow'

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`
}

const pool = new pg.Pool({ connectionString })

async function main() {
  const schema = readFileSync(join(here, '../server/db/schema.sql'), 'utf-8')
  await pool.query(schema)
  console.log('Схема применена')

  const users = [
    ['admin@wf.local', 'Андрей Админов', 'admin', 'admin123'],
    ['operator@wf.local', 'Ольга Операторова', 'operator', 'operator123'],
    ['agent@wf.local', 'Александр Агентов', 'agent', 'agent123'],
    ['agent2@wf.local', 'Ирина Исполнителева', 'agent', 'agent123'],
    ['client@wf.local', 'Кирилл Клиентов', 'client', 'client123'],
    ['inactive@wf.local', 'Дарья Деактивирована', 'agent', 'agent123'],
  ]
  for (const [email, name, role, password] of users) {
    await pool.query(
      `INSERT INTO users (email, name, role, password_hash, active)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING`,
      [email, name, role, hashPassword(password), email !== 'inactive@wf.local'],
    )
  }

  await pool.query(
    `INSERT INTO customers (name, company) VALUES
      ('Пётр Петров', 'ООО «Вектор»'),
      ('Светлана Соколова', 'АО «Горизонт»'),
      ('Михаил Морозов', 'ИП Морозов')
     ON CONFLICT DO NOTHING`,
  )

  await pool.query(
    `INSERT INTO categories (name) VALUES
      ('Инцидент'), ('Запрос на изменение'), ('Консультация'), ('Доступы')
     ON CONFLICT (name) DO NOTHING`,
  )

  // заявки — только если таблица пуста
  const { rows: count } = await pool.query('SELECT count(*)::int AS n FROM requests')
  if (count[0].n === 0) {
    const id = async (email) => (await pool.query('SELECT id FROM users WHERE email=$1', [email])).rows[0].id
    const admin = await id('admin@wf.local')
    const operator = await id('operator@wf.local')
    const agent = await id('agent@wf.local')
    const client = await id('client@wf.local')

    const reqs = [
      ['WF-1001', 'Не работает выгрузка отчёта', 'При нажатии «Экспорт» отчёт формируется бесконечно. Ошибка воспроизводится в Chrome и Firefox.', 'in_progress', 'high', client, agent, 1, 1],
      ['WF-1002', 'Добавить роль наблюдателя', 'Нужна роль с доступом только на чтение к отчётам и дашбордам.', 'new', 'medium', client, null, 2, 2],
      ['WF-1003', 'Консультация по тарифам', 'Клиент просит объяснить разницу между тарифами «Стандарт» и «Про».', 'done', 'low', admin, agent, 3, 3],
      ['WF-1004', 'Доступ к тестовому стенду', 'Выдать доступ новому сотруднику QA на стенд staging-2.', 'review', 'medium', operator, agent, 1, 4],
      ['WF-1005', 'Падение оплаты в проде', 'Платежи клиентов не проходят с 500-й ошибкой платёжного шлюза. Затронуты все новые заказы.', 'escalated', 'critical', client, agent, 2, 1],
    ]
    for (const [code, title, description, status, priority, author, assignee, customer, category] of reqs) {
      await pool.query(
        `INSERT INTO requests (code, title, description, status, priority, author_id, assignee_id, customer_id, category_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (code) DO NOTHING`,
        [code, title, description, status, priority, author, assignee, customer, category],
      )
    }

    // причина эскалации для демо-заявки
    await pool.query(
      `UPDATE requests SET escalation_reason = $1, escalated_at = now()
       WHERE code = 'WF-1005' AND status = 'escalated' AND escalation_reason IS NULL`,
      ['Массовые отказы платежей: нужен разработчик платёжного шлюза и менеджер продукта'],
    )

    const r1 = (await pool.query("SELECT id FROM requests WHERE code='WF-1001'")).rows[0].id
    await pool.query(
      'INSERT INTO comments (request_id, author_id, text) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
      [r1, agent, 'Смотрю логи: таймаут на стороне отчётного сервиса. Подготовлю фикс.'],
    )
  }

  console.log('Seed-данные добавлены')
  await pool.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
