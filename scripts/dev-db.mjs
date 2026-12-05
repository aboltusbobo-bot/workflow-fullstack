// Локальная БД без установки PostgreSQL: поднимает embedded PostgreSQL,
// применяет схему и seed, печатает готовый DATABASE_URL и держит процесс.
// Запуск: node scripts/dev-db.mjs  →  в другом терминале: set DATABASE_URL и npm run dev

import EmbeddedPostgres from 'embedded-postgres'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const PORT = 5544

const pg = new EmbeddedPostgres({
  databaseDir: join(here, '../.pg-data'),
  user: 'postgres',
  password: 'postgres',
  port: PORT,
  persistent: true,
})

// если кластер уже проинициализирован (перезапуск) — initdb не нужен
if (!existsSync(join(here, '../.pg-data/PG_VERSION'))) {
  await pg.initialise()
}
await pg.start()
try {
  await pg.createDatabase('workflow')
} catch {
  // база уже существует
}

const url = `postgres://postgres:postgres@localhost:${PORT}/workflow`

const seed = spawn(process.execPath, [join(here, 'seed.mjs')], {
  env: { ...process.env, DATABASE_URL: url },
  stdio: 'inherit',
})
seed.on('exit', (code) => {
  if (code === 0) {
    console.log('\nБаза готова. Запустите приложение:')
    console.log(`  $env:DATABASE_URL="${url}"   (PowerShell)`)
    console.log(`  set DATABASE_URL=${url}      (cmd)`)
    console.log('  npm run dev\n')
  }
})
console.log(`Embedded PostgreSQL запущен на порту ${PORT}. Остановка: Ctrl+C`)
