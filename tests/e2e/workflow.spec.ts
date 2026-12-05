// E2E-сценарии WorkFlow: полный цикл заявки + регрессии найденных багов.
// Селекторы опираются на текст интерфейса (рус.) — он стабилен в демо-данных.
import { expect, test, type Page } from '@playwright/test'

async function login(page: Page, email: string, password: string) {
  await page.goto('/login')
  // ждём гидратации Vue: иначе клик по кнопке уходит в нативный submit без обработчика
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

async function logout(page: Page) {
  await page.getByRole('button', { name: 'Выйти' }).click()
  // после выхода — публичный лендинг
  await expect(page).toHaveURL(/\/$/)
}

test.describe.serial('WorkFlow E2E', () => {
  const title = 'E2E: сломался сканер штрихкодов'

  test('полный цикл: login → create → assign → status → comment → logout', async ({ page }) => {
    // --- клиент создаёт заявку ---
    await login(page, 'client@wf.local', 'client123')

    await page.getByRole('button', { name: '+ Новая заявка' }).click()
    const modal = page.locator('.fixed.inset-0')
    await modal.locator('input').first().fill(title)
    await modal.locator('textarea').fill('Сканер на кассе 3 не считывает штрихкоды, горит красный индикатор.')
    await modal.getByRole('button', { name: 'Создать' }).click()

    // заявка появилась в списке
    const card = page.getByRole('link').filter({ hasText: title })
    await expect(card).toBeVisible()
    await logout(page)

    // --- оператор назначает исполнителя и берёт в работу ---
    await login(page, 'operator@wf.local', 'operator123')
    await page.getByRole('link').filter({ hasText: title }).click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()

    const assigneeSelect = page.locator('label', { hasText: 'Исполнитель' }).locator('select')
    await Promise.all([
      page.waitForResponse(
        (r) => /\/api\/requests\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() === 'PATCH' && r.ok(),
      ),
      assigneeSelect.selectOption({ label: 'Александр Агентов' }),
    ])

    await page.getByRole('button', { name: 'В работе' }).click()
    await expect(page.getByText('Статус изменён на «В работе»')).toBeVisible()
    await logout(page)

    // --- агент (исполнитель) отправляет на проверку и комментирует ---
    await login(page, 'agent@wf.local', 'agent123')
    await page.getByRole('link').filter({ hasText: title }).click()
    // ждём страницу заявки: на списке есть одноимённая кнопка фильтра
    await expect(page.getByRole('heading', { name: title })).toBeVisible()

    await page.getByRole('button', { name: 'На проверке' }).click()
    await expect(page.getByText('Статус изменён на «На проверке»')).toBeVisible()

    await page.locator('textarea[placeholder*="комментарий"]').fill('Диагностика завершена, сканер заменён.')
    await page.getByRole('button', { name: 'Отправить' }).click()
    await expect(page.getByText('Диагностика завершена, сканер заменён.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Комментарии (1)' })).toBeVisible()
    await logout(page)
  })

  test('регрессия: после logout приватная страница недоступна', async ({ page, request }) => {
    await login(page, 'operator@wf.local', 'operator123')
    await logout(page)

    // прямой переход на приватный route уводит на /login
    await page.goto('/app')
    await expect(page).toHaveURL(/\/login$/)

    // и API тоже отдаёт 401
    const res = await request.get('/api/requests')
    expect(res.status()).toBe(401)
  })

  test('регрессия: двойная отправка комментария невозможна', async ({ page }) => {
    await login(page, 'operator@wf.local', 'operator123')
    await page.getByRole('link').filter({ hasText: 'WF-1001' }).click()

    // замедляем POST комментария, чтобы второй клик попал «в полёт»
    await page.route('**/api/requests/*/comments', async (route) => {
      if (route.request().method() === 'POST') {
        await new Promise((r) => setTimeout(r, 700))
      }
      await route.continue()
    })

    const heading = page.getByRole('heading', { name: /Комментарии \(\d+\)/ })
    const before = Number((await heading.textContent())?.match(/\d+/)?.[0])

    await page.locator('textarea[placeholder*="комментарий"]').fill('Проверка двойной отправки')
    await page.getByRole('button', { name: 'Отправить' }).dblclick()

    await expect(page.getByRole('heading', { name: `Комментарии (${before + 1})` })).toBeVisible()
    // ровно один новый комментарий с этим текстом
    await expect(page.getByText('Проверка двойной отправки')).toHaveCount(1)
  })

  test('регрессия: гонка поиска — устаревший ответ не перезаписывает новый', async ({ page }) => {
    await login(page, 'operator@wf.local', 'operator123')

    // первый поисковый запрос (q=принтер) отвечает медленно
    await page.route('**/api/requests?**', async (route) => {
      const url = new URL(route.request().url())
      if (url.searchParams.get('q') === 'принтер') {
        await new Promise((r) => setTimeout(r, 1500))
      }
      await route.continue()
    })

    const search = page.locator('input[type=search]')
    await search.fill('принтер')
    await page.waitForTimeout(500) // debounce 300 мс — первый запрос ушёл
    await search.fill('WF-1004') // второй запрос уходит и отвечает раньше

    // ждём, пока «медленный» ответ точно придёт
    await page.waitForTimeout(2500)

    // список соответствует ПОСЛЕДНЕМУ запросу, а не устаревшему
    await expect(page.getByRole('link').filter({ hasText: 'WF-1004' })).toBeVisible()
    await expect(page.getByRole('link').filter({ hasText: 'WF-1001' })).toHaveCount(0)
    await expect(page).toHaveURL(/q=WF-1004/)
  })

  test('регрессия: фильтры и поиск переживают обновление страницы', async ({ page }) => {
    await login(page, 'operator@wf.local', 'operator123')

    // в первом тесте E2E-заявка переведена в «На проверке» — фильтруем по нему
    await page.locator('input[type=search]').fill('сканер')
    await page.getByRole('button', { name: 'На проверке', exact: true }).click()
    await expect(page).toHaveURL(/status=review/)
    await expect(page).toHaveURL(/q=/)

    // жёсткое обновление страницы — состояние берётся из URL
    await page.reload()
    await expect(page.locator('input[type=search]')).toHaveValue('сканер')
    await expect(page.getByRole('link').filter({ hasText: 'E2E: сломался сканер' })).toBeVisible()
    await expect(page.getByRole('link').filter({ hasText: 'WF-1002' })).toHaveCount(0) // status=new — отфильтрована
  })
})

test.describe('Публичные страницы (SSR-first)', () => {
  const publicPages = [
    ['/', 'Заявки под контролем'],
    ['/faq', 'Частые вопросы'],
    ['/help', 'Центр помощи'],
    ['/articles', 'База знаний'],
    ['/articles/roli-v-workflow', 'Роли: клиент, агент, оператор, администратор'],
  ]

  for (const [path, needle] of publicPages) {
    test(`${path}: доступна без авторизации, без hydration mismatch`, async ({ page }) => {
      const hydrationErrors: string[] = []
      page.on('console', (m) => {
        if (/hydrat|mismatch/i.test(m.text()) && m.type() !== 'debug') hydrationErrors.push(m.text())
      })
      page.on('pageerror', (e) => hydrationErrors.push(e.message))

      const res = await page.goto(path)
      expect(res?.status()).toBe(200)
      await expect(page.getByRole('heading', { name: needle, exact: false }).first()).toBeVisible()
      // ни одного предупреждения о гидратации
      expect(hydrationErrors).toEqual([])
    })
  }

  test('несуществующая статья отдаёт страницу 404', async ({ page }) => {
    const res = await page.goto('/articles/takoy-stati-net')
    expect(res?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible()
  })
})
