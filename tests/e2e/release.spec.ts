// E2E критических путей задания 8: эскалация с причиной, вложения, уведомления.
// Плюс smoke-тесты доступности: keyboard-only логин и Esc закрывает модалку.
import { expect, test, type Page } from '@playwright/test'

async function login(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.waitForFunction(() => {
    const el = document.querySelector('#__nuxt button[type=submit]')
    return !!el && '__vueParentComponent' in el
  })
  await page.getByPlaceholder('client@wf.local').fill(email)
  await page.locator('input[type=password]').fill(password)
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page).toHaveURL(/\/app$/)
  await expect(page.getByRole('heading', { name: 'Заявки' })).toBeVisible()
}

test.describe.serial('Критические пути: эскалация, вложения, уведомления', () => {
  const reason = 'E2E: массовый инцидент, нужен старший инженер'

  test('оператор эскалирует заявку с обязательной причиной', async ({ page }) => {
    await login(page, 'operator@wf.local', 'operator123')
    await page.getByRole('link').filter({ hasText: 'WF-1001' }).click()
    await expect(page.getByRole('heading', { name: /выгрузка отчёта/i })).toBeVisible()
    // ждём гидратацию Vue: иначе клик по кнопке статуса уходит без обработчика
    await page.waitForLoadState('networkidle')

    // кнопка перехода строится из shared-правил; эскалация открывает модалку
    await page.getByRole('button', { name: 'Эскалирована' }).click()
    const dialog = page.getByRole('dialog', { name: 'Эскалация заявки' })
    await expect(dialog).toBeVisible()

    // Esc закрывает модалку (keyboard navigation)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)

    // повторно открываем и заполняем причину
    await page.getByRole('button', { name: 'Эскалирована' }).click()
    await page.getByLabel('Причина эскалации').fill(reason)
    await page.getByRole('button', { name: 'Эскалировать' }).click()

    await expect(page.getByText('Заявка эскалирована')).toBeVisible()
    await expect(page.getByText(`Причина эскалации: ${reason}`)).toBeVisible()
  })

  test('исполнитель получает уведомление об эскалации', async ({ page }) => {
    await login(page, 'agent@wf.local', 'agent123')

    // счётчик на колоколе ведёт на страницу уведомлений
    await page.getByRole('link', { name: 'Уведомления' }).click()
    await expect(page).toHaveURL(/\/app\/notifications$/)
    await expect(page.getByText(/Заявка WF-1001 эскалирована/).first()).toBeVisible()
  })

  test('агент прикладывает файл к заявке', async ({ page }) => {
    await login(page, 'agent@wf.local', 'agent123')
    await page.getByRole('link').filter({ hasText: 'WF-1001' }).click()
    await page.waitForLoadState('networkidle')

    await page.getByLabel('Прикрепить файл').setInputFiles({
      name: 'logs.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('E2E: фрагмент лога ошибки отчётного сервиса'),
    })
    await expect(page.getByText('Файл «logs.txt» загружен')).toBeVisible()
    await expect(page.getByRole('link', { name: 'logs.txt' })).toBeVisible()
  })

  test('keyboard-only: логин без мыши', async ({ page }) => {
    await page.goto('/login')
    await page.waitForFunction(() => {
      const el = document.querySelector('#__nuxt button[type=submit]')
      return !!el && '__vueParentComponent' in el
    })
    // фокус в начало страницы и дальше только Tab/ввод/Enter
    await page.locator('body').press('Tab')
    const email = page.getByPlaceholder('client@wf.local')
    // идём табом до поля email (максимум 6 шагов)
    for (let i = 0; i < 6 && !(await email.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press('Tab')
    }
    await expect(email).toBeFocused()
    await page.keyboard.type('client@wf.local')
    await page.keyboard.press('Tab')
    await page.keyboard.type('client123')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/app$/)
  })
})
