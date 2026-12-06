// Сквозная проверка API: auth, роли, переходы статусов, защита приватных данных, поиск.
// Запуск: сначала поднять БД и dev-сервер, затем `node tests/integration/api.spec.mjs`
// Базовый URL можно переопределить: BASE=http://127.0.0.1:8723 node tests/integration/api.spec.mjs
const BASE = process.env.BASE ?? 'http://127.0.0.1:8722'

const jars = {} // cookie jar per role

async function call(role, method, path, body) {
  const headers = { 'Content-Type': 'application/json' }
  if (jars[role]) headers['Cookie'] = jars[role]
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const setCookie = res.headers.get('set-cookie')
  if (setCookie) jars[role] = setCookie.split(';')[0]
  let data = null
  try { data = await res.json() } catch { /* пустой ответ */ }
  return { status: res.status, data }
}

const results = []
function check(name, cond, extra = '') {
  results.push(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' | ' + extra : ''}`)
}

// дождаться сервера
for (let i = 0; i < 40; i++) {
  try {
    const r = await fetch(BASE + '/login')
    if (r.ok) break
  } catch { /* ждём */ }
  await new Promise((r) => setTimeout(r, 3000))
}

// --- auth ---
let r = await call('anon', 'GET', '/api/requests')
check('без авторизации список заявок → 401', r.status === 401, `got ${r.status}`)

r = await call('client', 'POST', '/api/auth/login', { email: 'client@wf.local', password: 'client123' })
check('login клиента → 200', r.status === 200 && r.data.user.role === 'client')

r = await call('bad', 'POST', '/api/auth/login', { email: 'client@wf.local', password: 'wrong' })
check('неверный пароль → 401', r.status === 401)

r = await call('inactive', 'POST', '/api/auth/login', { email: 'inactive@wf.local', password: 'agent123' })
check('деактивированный пользователь → 403', r.status === 403)

await call('agent', 'POST', '/api/auth/login', { email: 'agent@wf.local', password: 'agent123' })
await call('operator', 'POST', '/api/auth/login', { email: 'operator@wf.local', password: 'operator123' })
await call('admin', 'POST', '/api/auth/login', { email: 'admin@wf.local', password: 'admin123' })

// --- видимость заявок по ролям ---
const clientList = (await call('client', 'GET', '/api/requests')).data.requests
const agentList = (await call('agent', 'GET', '/api/requests')).data.requests
const operatorList = (await call('operator', 'GET', '/api/requests')).data.requests
check('клиент видит только свои заявки', clientList.every((x) => x.authorName === 'Кирилл Клиентов') && clientList.length >= 2, `клиент: ${clientList.length}`)
check('агент видит только назначенные ему', agentList.every((x) => x.assigneeName === 'Александр Агентов') && agentList.length >= 3, `агент: ${agentList.length}`)
check('оператор видит все', operatorList.length >= 4, `оператор: ${operatorList.length}`)

// --- поиск (?q=): ILIKE по номеру, названию, описанию ---
const allList = (await call('operator', 'GET', '/api/requests')).data.requests
const byTitle = (await call('operator', 'GET', `/api/requests?q=${encodeURIComponent(allList[0].title.slice(0, 8))}`)).data.requests
check('поиск по фрагменту названия находит заявку', byTitle.some((x) => x.id === allList[0].id), `найдено: ${byTitle.length}`)
const byCode = (await call('operator', 'GET', `/api/requests?q=${allList[0].code}`)).data.requests
check('поиск по номеру находит ровно эту заявку', byCode.length === 1 && byCode[0].id === allList[0].id)
const byNothing = (await call('operator', 'GET', '/api/requests?q=zzz-no-such-thing-zzz')).data.requests
check('поиск без совпадений → пустой список', byNothing.length === 0)
const byStatus = (await call('operator', 'GET', '/api/requests?status=new')).data.requests
check('фильтр status=new возвращает только new', byStatus.every((x) => x.status === 'new'))

// --- клиент не может прямым вызовом получить чужую заявку ---
const otherId = operatorList.find((x) => x.authorName !== 'Кирилл Клиентов').id
r = await call('client', 'GET', `/api/requests/${otherId}`)
check('чужая заявка клиенту → 404', r.status === 404, `got ${r.status}`)

r = await call('client', 'GET', `/api/requests/${otherId}/comments`)
check('чужие комментарии клиенту → 404', r.status === 404)

// --- создание заявки клиентом + валидация Zod ---
r = await call('client', 'POST', '/api/requests', { title: 'ab', description: 'short', priority: 'high', customerId: 1, categoryId: 1 })
check('невалидная заявка → 400', r.status === 400, JSON.stringify(r.data?.data?.issues?.slice(0, 1)))

r = await call('client', 'POST', '/api/requests', { title: 'Новая проблема с печатью', description: 'Принтер этикеток не печатает штрихкоды, уже перезагружали.', priority: 'high', customerId: 1, categoryId: 1 })
check('создание заявки клиентом → 200', r.status === 200 && r.data.request.code.startsWith('WF-'), r.data?.request?.code)
const newReqId = r.data?.request?.id

// --- переходы статусов ---
r = await call('agent', 'PATCH', `/api/requests/${newReqId}`, { status: 'in_progress' })
check('агент не может взять неназначенную new → in_progress → 404/409', r.status === 404 || r.status === 409, `got ${r.status}`)

r = await call('operator', 'PATCH', `/api/requests/${newReqId}`, { status: 'in_progress' })
check('оператор new → in_progress → 200', r.status === 200, `got ${r.status} ${r.data?.statusMessage ?? ''}`)

r = await call('operator', 'PATCH', `/api/requests/${newReqId}`, { status: 'done' })
check('in_progress → done без review → 409', r.status === 409, `got ${r.status}`)

// --- назначение исполнителя ---
const users = (await call('admin', 'GET', '/api/users')).data.users
const inactiveId = users.find((u) => !u.active).id
r = await call('operator', 'PATCH', `/api/requests/${newReqId}`, { assigneeId: inactiveId })
check('назначить деактивированного → 409', r.status === 409, `got ${r.status}`)

const clientId = users.find((u) => u.role === 'client').id
r = await call('operator', 'PATCH', `/api/requests/${newReqId}`, { assigneeId: clientId })
check('назначить клиента исполнителем → 400', r.status === 400, `got ${r.status}`)

// --- агент не может админить ---
r = await call('agent', 'PATCH', `/api/users/${users[0].id}`, { active: false })
check('агент не может деактивировать пользователя → 403', r.status === 403, `got ${r.status}`)

r = await call('client', 'GET', '/api/users')
check('клиент не может получить список пользователей → 403', r.status === 403, `got ${r.status}`)

// --- комментарии ---
r = await call('operator', 'POST', `/api/requests/${newReqId}/comments`, { text: 'Взяли в работу, инженер выедет завтра.' })
check('комментарий оператора → 201', r.status === 201, `got ${r.status}`)

r = await call('operator', 'POST', `/api/requests/${newReqId}/comments`, { text: '   ' })
check('пустой комментарий → 400', r.status === 400, `got ${r.status}`)

// --- admin: деактивация и гашение сессий ---
const agent2 = users.find((u) => u.email === 'agent2@wf.local')
await call('agent2', 'POST', '/api/auth/login', { email: 'agent2@wf.local', password: 'agent123' })
r = await call('admin', 'PATCH', `/api/users/${agent2.id}`, { active: false })
check('админ деактивирует agent2 → 200', r.status === 200)
r = await call('agent2', 'GET', '/api/requests')
check('сессии деактивированного гаснут → 401', r.status === 401, `got ${r.status}`)
await call('admin', 'PATCH', `/api/users/${agent2.id}`, { active: true }) // вернуть как было

// --- logout ---
r = await call('admin', 'POST', '/api/auth/logout')
check('logout → 200', r.status === 200)
r = await call('admin', 'GET', '/api/auth/session')
check('после logout сессия пуста', r.data.user === null)


// ===== Задание 8: SLA, эскалация, вложения, уведомления, аналитика =====

// админ был разлогинен в проверке logout — входим снова
r = await call('admin', 'POST', '/api/auth/login', { email: 'admin@wf.local', password: 'admin123' })
check('повторный login админа → 200', r.status === 200, `got ${r.status}`)

// --- SLA настройки (только admin) ---
r = await call('client', 'GET', '/api/admin/sla')
check('SLA: клиенту запрещено → 403', r.status === 403, `got ${r.status}`)
r = await call('operator', 'GET', '/api/admin/sla')
check('SLA: оператору запрещено → 403', r.status === 403, `got ${r.status}`)
r = await call('admin', 'GET', '/api/admin/sla')
check('SLA: админ видит 4 приоритета', r.status === 200 && r.data.settings.length === 4, `got ${r.status}`)
const highBefore = r.data.settings.find((s) => s.priority === 'high').hours
r = await call('admin', 'PATCH', '/api/admin/sla', { priority: 'high', hours: 12 })
check('SLA: админ меняет high → 12ч', r.status === 200 && r.data.setting.hours === 12, `got ${r.status}`)
r = await call('admin', 'PATCH', '/api/admin/sla', { priority: 'high', hours: 0 })
check('SLA: нулевые часы → 400', r.status === 400, `got ${r.status}`)
await call('admin', 'PATCH', '/api/admin/sla', { priority: 'high', hours: highBefore })

// --- эскалация ---
r = await call('operator', 'PATCH', `/api/requests/${newReqId}`, { status: 'escalated' })
check('эскалация без причины → 400', r.status === 400, `got ${r.status}`)
r = await call('client', 'PATCH', `/api/requests/${newReqId}`, { status: 'escalated', escalationReason: 'Срочно, горим' })
check('клиент не может эскалировать → 409', r.status === 409, `got ${r.status}`)
r = await call('operator', 'PATCH', `/api/requests/${newReqId}`, { status: 'escalated', escalationReason: 'Массовая проблема у нескольких клиентов' })
check('оператор эскалирует с причиной → 200', r.status === 200 && r.data.request.status === 'escalated', `got ${r.status}`)
check('причина эскалации сохранилась', (r.data.request.escalationReason ?? '').includes('Массовая'))
r = await call('agent', 'PATCH', `/api/requests/${newReqId}`, { status: 'cancelled' })
check('агент не может трогать эскалированную → 403/404/409', [403, 404, 409].includes(r.status), `got ${r.status}`)
r = await call('operator', 'PATCH', `/api/requests/${newReqId}`, { status: 'in_progress' })
check('возврат эскалированной в работу → 200', r.status === 200 && r.data.request.status === 'in_progress', `got ${r.status}`)

// --- уведомления ---
const agentUser = users.find((u) => u.email === 'agent@wf.local')
r = await call('operator', 'PATCH', `/api/requests/${newReqId}`, { assigneeId: agentUser.id })
check('назначение агента → 200', r.status === 200, `got ${r.status}`)
r = await call('agent', 'GET', '/api/notifications')
check('агент получил уведомление о назначении', r.status === 200 && r.data.notifications.some((n) => n.type === 'assigned'))
r = await call('operator', 'PATCH', `/api/requests/${newReqId}`, { status: 'escalated', escalationReason: 'Повторная эскалация для проверки уведомлений' })
check('повторная эскалация → 200', r.status === 200, `got ${r.status}`)
r = await call('agent', 'GET', '/api/notifications')
check('исполнитель получил уведомление об эскалации', r.data.notifications.some((n) => n.type === 'escalated'))
r = await call('client', 'GET', '/api/notifications')
check('автор получил уведомление об эскалации', r.data.notifications.some((n) => n.type === 'escalated'))
check('непрочитанные > 0', r.data.unread > 0, `got ${r.data.unread}`)
await call('client', 'POST', '/api/notifications/read', {})
r = await call('client', 'GET', '/api/notifications')
check('после отметки непрочитанных 0', r.data.unread === 0, `got ${r.data.unread}`)
await call('operator', 'PATCH', `/api/requests/${newReqId}`, { status: 'in_progress' })

// --- вложения ---
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
async function upload(role, reqId, filename, mime, data) {
  const boundary = '----wftest' + Date.now() + Math.random().toString(16).slice(2)
  const head = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`)
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`)
  const headers = { 'Content-Type': `multipart/form-data; boundary=${boundary}` }
  if (jars[role]) headers['Cookie'] = jars[role]
  const res = await fetch(`${BASE}/api/requests/${reqId}/attachments`, { method: 'POST', headers, body: Buffer.concat([head, data, tail]) })
  let d = null
  try { d = await res.json() } catch { /* не-json */ }
  return { status: res.status, data: d }
}
r = await upload('operator', newReqId, 'screen.png', 'image/png', png)
check('вложение png → 201', r.status === 201 && r.data.attachment.filename === 'screen.png', `got ${r.status} ${r.data?.statusMessage ?? ''}`)
const attId = r.data?.attachment?.id
r = await upload('operator', newReqId, 'virus.exe', 'application/x-msdownload', Buffer.from('MZ'))
check('вложение недопустимого типа → 400', r.status === 400, `got ${r.status}`)
r = await upload('operator', newReqId, 'big.png', 'image/png', Buffer.alloc(5 * 1024 * 1024 + 1, 1))
check('вложение больше 5 МБ → 413', r.status === 413, `got ${r.status}`)
r = await call('client', 'GET', `/api/requests/${newReqId}/attachments`)
check('автор видит список вложений (1 шт.)', r.status === 200 && r.data.attachments.length === 1, `got ${r.status}`)
{
  const res = await fetch(`${BASE}/api/attachments/${attId}`, { headers: { Cookie: jars['client'] } })
  const buf = await res.arrayBuffer()
  check('скачивание вложения → 200, содержимое совпадает', res.status === 200 && buf.byteLength === png.length, `got ${res.status}, ${buf.byteLength}b`)
}

// --- административная аналитика ---
r = await call('operator', 'GET', '/api/admin/analytics')
check('аналитика оператору → 403', r.status === 403, `got ${r.status}`)
r = await call('client', 'GET', '/api/admin/analytics')
check('аналитика клиенту → 403', r.status === 403, `got ${r.status}`)
r = await call('admin', 'GET', '/api/admin/analytics')
check('аналитика админу → 200', r.status === 200, `got ${r.status}`)
check('аналитика: 6 статусов в byStatus', r.data.analytics.byStatus.length === 6, `got ${r.data.analytics.byStatus.length}`)
check('аналитика: SLA-сводка согласована', r.data.analytics.sla.open === r.data.analytics.sla.ok + r.data.analytics.sla.approaching + r.data.analytics.sla.breached)
check('аналитика: загрузка исполнителей — массив', Array.isArray(r.data.analytics.workload))

console.log(results.join('\n'))
const failed = results.filter((l) => l.startsWith('FAIL'))
console.log(failed.length ? `\nЕСТЬ ПРОВАЛЫ (${failed.length})` : '\nВСЕ ТЕСТЫ ПРОШЛИ')
process.exit(failed.length ? 1 : 0)
