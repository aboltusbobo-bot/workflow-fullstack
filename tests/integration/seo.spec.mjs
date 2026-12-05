// Проверка SEO-контракта публичных страниц: SSR-контент, уникальные метаданные,
// canonical + Open Graph, robots.txt, sitemap.xml, настоящий 404.
// Запуск: node tests/integration/seo.spec.mjs (нужен запущенный сервер, BASE переопределяется)
const BASE = process.env.BASE ?? 'http://127.0.0.1:8722'

const results = []
function check(name, cond, extra = '') {
  results.push(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' | ' + extra : ''}`)
}

function meta(html, key, attr = 'name') {
  const m = html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))
  return m?.[1] ?? null
}

// дождаться сервера
for (let i = 0; i < 40; i++) {
  try {
    const r = await fetch(BASE + '/login')
    if (r.ok) break
  } catch { /* ждём */ }
  await new Promise((r) => setTimeout(r, 3000))
}

// --- публичные страницы отдают содержательный HTML без авторизации ---
const pages = [
  ['/', 'Заявки под контролем', 'WorkFlow — система заявок для команд'],
  ['/faq', 'Частые вопросы', 'Частые вопросы — WorkFlow'],
  ['/help', 'Центр помощи', 'Центр помощи — WorkFlow'],
  ['/articles', 'База знаний', 'База знаний — WorkFlow'],
  ['/articles/roli-v-workflow', 'Роли: клиент, агент', 'Роли: клиент, агент, оператор, администратор — WorkFlow'],
]

const titles = new Set()
const descriptions = new Set()

for (const [path, needle, expectedTitle] of pages) {
  const res = await fetch(BASE + path)
  const html = await res.text()
  check(`${path} → 200 и содержательный SSR-HTML`, res.status === 200 && html.includes(needle))

  const title = html.match(/<title>([^<]*)<\/title>/)?.[1]
  check(`${path}: уникальный title`, title === expectedTitle, title ?? 'нет')
  titles.add(title)

  const desc = meta(html, 'description')
  check(`${path}: есть description`, !!desc && desc.length > 20)
  descriptions.add(desc)

  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1]
  check(`${path}: canonical ведёт на страницу`, !!canonical && canonical.endsWith(path === '/' ? '/' : path), canonical ?? 'нет')

  const ogTitle = meta(html, 'og:title', 'property')
  const ogUrl = meta(html, 'og:url', 'property')
  check(`${path}: Open Graph (og:title, og:url)`, ogTitle === expectedTitle && !!ogUrl)
}
check('все title уникальны между страницами', titles.size === pages.length, `${titles.size}/${pages.length}`)
check('все description уникальны между страницами', descriptions.size === pages.length, `${descriptions.size}/${pages.length}`)

// --- 404 ---
let res = await fetch(BASE + '/articles/ne-sushchestvuyushchaya-statya')
check('несуществующая статья → HTTP 404', res.status === 404, `got ${res.status}`)
const html404 = await res.text()
check('404 показывает кастомную страницу', html404.includes('не найдена'))

// --- robots.txt и sitemap.xml ---
res = await fetch(BASE + '/robots.txt')
const robots = await res.text()
check('robots.txt: 200, запрещает приватные разделы', res.status === 200 && robots.includes('Disallow: /app') && robots.includes('Disallow: /api'))
check('robots.txt: ссылается на sitemap', robots.includes('Sitemap:'))

res = await fetch(BASE + '/sitemap.xml')
const sitemap = await res.text()
check('sitemap.xml: 200, валидный urlset', res.status === 200 && sitemap.includes('<urlset'))
check('sitemap.xml: содержит публичные страницы', ['/faq', '/help', '/articles', '/articles/roli-v-workflow'].every((p) => sitemap.includes(p)))

// --- приватные разделы требуют авторизации ---
res = await fetch(BASE + '/app', { redirect: 'manual' })
check('/app без сессии → редирект на /login', res.status === 302 && (res.headers.get('location') ?? '').includes('/login'), `got ${res.status}`)

console.log(results.join('\n'))
const failed = results.filter((l) => l.startsWith('FAIL'))
console.log(failed.length ? `\nЕСТЬ ПРОВАЛЫ (${failed.length})` : '\nВСЕ ТЕСТЫ ПРОШЛИ')
process.exit(failed.length ? 1 : 0)
