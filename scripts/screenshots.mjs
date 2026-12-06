// Скриншоты ключевых экранов для README (docs/screenshots/).
// Запуск: поднять сервер (8740) и `node scripts/screenshots.mjs`

import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const BASE = process.argv[2] ?? 'http://127.0.0.1:8740'
const OUT = fileURLToPath(new URL('../docs/screenshots/', import.meta.url))
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

async function login(email, password) {
  await page.goto(`${BASE}/login`)
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(800) // ждём гидратацию (prod-сборка без dev-маркеров)
  await page.getByPlaceholder('client@wf.local').fill(email)
  await page.locator('input[type=password]').fill(password)
  await page.getByRole('button', { name: 'Войти' }).click()
  try {
    await page.waitForURL(/\/app$/, { timeout: 8000 })
  } catch {
    // клик ушёл до гидратации — ждём и повторяем
    await page.waitForTimeout(2000)
    await page.getByRole('button', { name: 'Войти' }).click()
    await page.waitForURL(/\/app$/, { timeout: 10000 })
  }
}

async function shot(name) {
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}${name}.png` })
  console.log('→', name)
}

// публичный лендинг
await page.goto(`${BASE}/`)
await page.waitForLoadState('networkidle')
await shot('01-landing')

// список заявок оператора
await login('operator@wf.local', 'operator123')
await shot('02-requests')

// карточка эскалированной заявки (SLA-бейдж, причина, вложения)
await page.goto(`${BASE}/requests/5`) // WF-1005 escalated (seed)
await page.waitForLoadState('networkidle')
await shot('03-request-escalated')

// уведомления
await page.goto(`${BASE}/app/notifications`)
await shot('04-notifications')

// выйти и зайти админом
await page.getByRole('button', { name: 'Выйти' }).click()
await login('admin@wf.local', 'admin123')

// SLA-настройки
await page.goto(`${BASE}/admin/sla`)
await page.waitForLoadState('networkidle')
await shot('05-admin-sla')

// аналитика
await page.goto(`${BASE}/admin/analytics`)
await page.waitForLoadState('networkidle')
await shot('06-admin-analytics')

await browser.close()
console.log('Скриншоты сохранены в docs/screenshots/')
