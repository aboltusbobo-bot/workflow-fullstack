import { defineConfig, devices } from '@playwright/test'

// E2E прогоняется против отдельного dev-сервера (порт 8723) и отдельной
// embedded-БД (порт 5545) — всё это поднимает scripts/e2e.mjs.
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  retries: 0,
  workers: 1, // сценарии зависят от состояния БД — строго последовательно
  use: {
    baseURL: 'http://127.0.0.1:8723',
    locale: 'ru-RU',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
