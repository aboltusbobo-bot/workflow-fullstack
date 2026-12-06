// Entrypoint production-контейнера: ждёт PostgreSQL, применяет схему и seed
// (оба идемпотентны), затем запускает собранный Nitro-сервер.

import { spawn } from 'node:child_process'
import pg from 'pg'

const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/workflow'

async function waitForDb(attempts = 30) {
  for (let i = 1; i <= attempts; i++) {
    try {
      const client = new pg.Client({ connectionString: DATABASE_URL })
      await client.connect()
      await client.end()
      console.log('PostgreSQL доступен')
      return
    } catch {
      console.log(`Жду PostgreSQL… (${i}/${attempts})`)
      await new Promise((r) => setTimeout(r, 2000))
    }
  }
  throw new Error('PostgreSQL не поднялся за отведённое время')
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: 'inherit', env: process.env })
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} завершился с кодом ${code}`))))
  })
}

await waitForDb()
await run(process.execPath, ['scripts/seed.mjs'])
await run(process.execPath, ['.output/server/index.mjs'])
