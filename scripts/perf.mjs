// Performance-замер набора страниц: TTFB, полное время, вес HTML,
// суммарный initial JavaScript и изображения (по ссылкам из HTML).
// Запуск: node scripts/perf.mjs http://127.0.0.1:8740

const BASE = process.argv[2] ?? 'http://127.0.0.1:8740'
const PATHS = ['/', '/faq', '/help', '/articles', '/articles/roli-v-workflow']

async function measure(path) {
  const t0 = performance.now()
  const res = await fetch(BASE + path)
  const ttfb = performance.now() - t0
  const html = await res.text()
  const total = performance.now() - t0

  // initial JS: все <script src> из первого HTML
  const jsUrls = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1])
  const imgUrls = [...new Set([...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1]))]

  let jsBytes = 0
  for (const u of new Set(jsUrls)) {
    const r = await fetch(BASE + u)
    jsBytes += Number(r.headers.get('content-length') ?? 0)
    if (!r.headers.get('content-length')) jsBytes += (await r.arrayBuffer()).byteLength
  }
  let imgBytes = 0
  for (const u of imgUrls) {
    const r = await fetch(u.startsWith('http') ? u : BASE + u)
    imgBytes += (await r.arrayBuffer()).byteLength
  }

  return {
    path,
    status: res.status,
    ttfb: ttfb.toFixed(1),
    total: total.toFixed(1),
    htmlKB: (Buffer.byteLength(html) / 1024).toFixed(1),
    jsCount: new Set(jsUrls).size,
    jsKB: (jsBytes / 1024).toFixed(1),
    imgKB: (imgBytes / 1024).toFixed(1),
  }
}

console.log(`Замер против ${BASE}`)
console.log('path | status | TTFB ms | total ms | HTML KB | JS files | JS KB | img KB')
console.log('---')
for (const p of PATHS) {
  const m = await measure(p)
  console.log(Object.values(m).join(' | '))
}
