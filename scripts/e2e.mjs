// Оркестратор E2E: поднимает изолированную embedded-БД (порт 5545, временная),
// применяет схему и seed, стартует dev-сервер Nuxt (порт 8723),
// ждёт готовности, запускает Playwright и всё корректно гасит.
// Запуск: npm run test:e2e

import EmbeddedPostgres from 'embedded-postgres'
import { spawn } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const PG_PORT = 5545
const WEB_PORT = 8723
const DATABASE_URL = `postgres://postgres:postgres@localhost:${PG_PORT}/workflow`

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd: root, stdio: 'inherit', ...opts })
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))))
  })
}

async function waitFor(url, tries = 90) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url)
      if (r.ok) return
    } catch { /* ещё не поднялся */ }
    await new Promise((r) => setTimeout(r, 2000))
  }
  throw new Error(`Сервер не поднялся: ${url}`)
}

console.log('→ Поднимаю временную embedded-БД…')
rmSync(join(root, '.pg-e2e'), { recursive: true, force: true, maxRetries: 3 }) // остатки прошлого запуска — нужна чистая база
const pg = new EmbeddedPostgres({
  databaseDir: join(root, '.pg-e2e'),
  user: 'postgres',
  password: 'postgres',
  port: PG_PORT,
  persistent: false, // временная БД: удалится после остановки
})
await pg.initialise()
await pg.start()
await pg.createDatabase('workflow')
console.log(`✓ БД готова (порт ${PG_PORT})`)

let server
let exitCode = 1
try {
  console.log('→ Применяю схему и seed…')
  await run(process.execPath, [join(root, 'scripts/seed.mjs')], {
    env: { ...process.env, DATABASE_URL },
  })

  console.log('→ Запускаю dev-сервер Nuxt…')
  server = spawn('npx', ['nuxt', 'dev', '--port', String(WEB_PORT), '--host', '127.0.0.1'], {
    cwd: root,
    env: { ...process.env, DATABASE_URL, NUXT_IGNORE_LOCK: '1' }, // свой порт — lock от основного dev-сервера не мешает
    shell: true, // npx на Windows — .cmd, нужен shell; пути без пробелов
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  server.stderr.on('data', (d) => process.stderr.write(d))

  await waitFor(`http://127.0.0.1:${WEB_PORT}/login`)
  console.log(`✓ Dev-сервер готов (порт ${WEB_PORT})`)

  console.log('→ Запускаю Playwright…')
  try {
    await run('npx playwright test', [], { shell: true })
    exitCode = 0
  } catch {
    exitCode = 1
  }
} finally {
  if (server) server.kill()
  await pg.stop()
  process.exit(exitCode)
}
