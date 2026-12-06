# WorkFlow Full-Stack — Nuxt 4 + Nitro + PostgreSQL

Полнофункциональная система заявок: собственная база данных PostgreSQL, серверные endpoints на Nitro, авторизация с сессиями, ролевая модель и серверная проверка прав для каждой защищённой операции.

## Стек

- **Nuxt 4 + Nitro** (server routes)
- **PostgreSQL** (схема: `server/db/schema.sql`)
- **TypeScript**
- **Zod** — типобезопасная валидация всех входных данных API
- **Pinia** — сессия пользователя на клиенте
- **Tailwind CSS 4**

## Роли и права

| Действие | Client | Agent | Operator | Admin |
|---|:-:|:-:|:-:|:-:|
| Создать заявку | ✅ | ✅ | ✅ | ✅ |
| Видеть заявки | только свои | только назначенные | все | все |
| Менять текст/приоритет | свои | — | ✅ | ✅ |
| Переходы статусов | отмена своей `new` | по матрице, если исполнитель | по матрице | по матрице |
| Назначать исполнителя | — | — | ✅ | ✅ |
| Управление пользователями | — | — | — | ✅ |

Сервер проверяет права **на каждой** защищённой операции — сокрытие кнопок в UI лишь отражение серверных правил (`shared/utils/transitions.ts`).

### Правила переходов статусов

```
new         → in_progress  (operator, admin)
new         → cancelled    (client-автор, operator, admin)
in_progress → review       (исполнитель, operator, admin)
in_progress → cancelled    (operator, admin)
review      → done         (operator, admin)
review      → in_progress  (operator, admin)
review      → cancelled    (operator, admin)
done, cancelled → финальные, переходов нет
```

## API endpoints

| Метод | Путь | Описание |
|---|---|---|
| POST | `/api/auth/login` | вход, выдача сессионной cookie (httpOnly) |
| POST | `/api/auth/logout` | выход, удаление сессии |
| GET | `/api/auth/session` | текущий пользователь |
| GET | `/api/requests` | список заявок с видимостью по роли |
| POST | `/api/requests` | создание заявки |
| GET | `/api/requests/:id` | заявка (чужая → 404) |
| PATCH | `/api/requests/:id` | изменение полей/статуса/исполнителя с проверкой прав |
| GET/POST | `/api/requests/:id/comments` | комментарии (только для видящих заявку) |
| GET | `/api/users` | пользователи (agent — только активные сотрудники, client — 403) |
| PATCH | `/api/users/:id` | активация/роль — только admin |
| GET | `/api/customers`, `/api/categories` | справочники для форм |

## Коды ошибок

`400` — валидация Zod (с перечнем проблем) · `401` — не авторизован · `403` — роль не позволяет · `404` — нет ресурса или нет доступа к нему · `409` — конфликт бизнес-правил (недопустимый переход статуса, деактивированный исполнитель).

## Безопасность

- Пароли — scrypt-хеши, сессии — в таблице `sessions` с истечением, cookie httpOnly.
- Приватные данные не отдаются неавторизованным (401) и чужакам (404 — не раскрываем факт существования).
- Деактивация пользователя гасит все его сессии; деактивированного нельзя назначить исполнителем (409).
- Административные действия — только admin (агент/оператор получают 403).
- Изоляция слоёв: общий код только через `#shared/*`; `server/db` и `server/auth` не импортируются в `app/`.

## Запуск

### Вариант 1: Docker (рекомендуется)

```bash
docker compose up -d
npm install
npm run seed          # схема + демо-данные
npm run dev
```

### Вариант 2: без установки PostgreSQL (embedded)

```bash
npm install
npm run db:embedded   # поднимет встроенный PostgreSQL на :5544, применит схему и seed
# в другом терминале:
set DATABASE_URL=postgres://postgres:postgres@localhost:5544/workflow
npm run dev
```

### Вариант 3: существующий PostgreSQL

```bash
set DATABASE_URL=postgres://user:password@host:5432/workflow
npm run seed
npm run dev
```

## Демо-доступы (после seed)

| Роль | Email | Пароль |
|---|---|---|
| Клиент | client@wf.local | client123 |
| Агент | agent@wf.local | agent123 |
| Оператор | operator@wf.local | operator123 |
| Администратор | admin@wf.local | admin123 |
| Агент (деактивирован) | inactive@wf.local | agent123 |

## Публичные страницы и SEO

Публичная часть (`/`, `/faq`, `/help`, `/articles`, `/articles/:slug`) отделена от приватного кабинета (`/app`, `/requests/:id`, `/admin/users`):

- **SSR-first / SSG**: публичные страницы пререндерятся в статику при сборке (`routeRules` + `nitro.prerender.routes`), содержательный HTML — уже в первом ответе; кабинет — SSR.
- **Метаданные**: уникальные `title`, `description`, `canonical`, Open Graph на каждой странице (`app/composables/useSeo.ts`); базовый URL — `NUXT_PUBLIC_SITE_URL`.
- **`public/robots.txt`** (приватные разделы закрыты от индексации) и **`public/sitemap.xml`**.
- **404**: несуществующая статья или заявка → настоящий HTTP 404 с кастомной страницей (`app/error.vue`).
- **Производительность**: замеры до/после, бюджет и обоснования оптимизаций — `docs/PERFORMANCE.md`.

## Тестирование

Три уровня тестов, структура — `tests/unit`, `tests/integration`, `tests/e2e`:

```bash
npm run test               # unit: бизнес-правила переходов, Zod-схемы, composables (vitest, 36 тестов)
npm run test:integration   # 28 сквозных API-тестов (нужны запущенные БД и dev-сервер)
node tests/integration/seo.spec.mjs  # SEO-контракт: метаданные, 404, robots/sitemap
npm run test:e2e           # Playwright: поднимает изолированную БД и dev-сервер сам
npm run lint               # статический анализ: nuxt typecheck (vue-tsc)
npm run build              # продакшн-сборка (включает typecheck)
```

## Возможности (задание 8)

- **SLA по приоритетам**: настраивается админом на странице `/admin/sla` (API `/api/admin/sla`). Дедлайн = создание + часы SLA; при 80% времени исполнитель получает уведомление `sla_approaching`.
- **Статус `escalated`** с обязательной причиной (проверяется Zod-схемой и сервисом); правила переходов — в `shared/utils/transitions.ts`.
- **Вложения** к заявкам: до 5 МБ, не больше 10 файлов, типы PNG/JPEG/WebP/PDF/TXT (лимиты — `shared/utils/attachments.ts`, проверяются и на клиенте, и на сервере).
- **Уведомления**: о назначении исполнителем, эскалации и приближении SLA. Колокол в шапке, страница `/app/notifications`, отметка о прочтении.
- **Административная аналитика** `/admin/analytics`: заявки по статусам, соблюдение SLA (в норме / на исходе / просрочены), загрузка исполнителей.

- **Unit** (`tests/unit/`): матрица переходов статусов и ролей, валидация входных данных, `useSingleFlight` (двойная отправка), `useLatestQuery` (гонка запросов).
- **Integration** (`tests/integration/api.spec.mjs`): авторизация, видимость по ролям, поиск `?q=`, фильтр статуса, запрет чужих заявок, переходы, коды 400/401/403/404/409, logout.
- **E2E** (`tests/e2e/workflow.spec.ts`): полный цикл login → создание заявки → назначение исполнителя → смена статуса → комментарий → logout, плюс регрессии на каждый баг из `BUGS.md`. Запускается изолированно: временная embedded-БД (порт 5545) + отдельный dev-сервер (порт 8723), всё гасится после прогона.

Найденные и исправленные баги (шаги воспроизведения, root cause, фикс, регрессионные тесты) — в `BUGS.md`.

## Структура

Подробное описание слоёв, правил зависимостей и ключевые решения (ADR) — в `docs/ARCHITECTURE.md`.

```
app/                     # клиент (только app-код)
├── features/<домен>/composables/  # оркестрация доменов: requests, comments,
│                                  # users, customers, auth, notifications
├── composables/         # ядро: useSingleFlight, useLatestQuery, useApiError, useSeo
├── middleware/auth.global.ts
├── pages/               # тонкие страницы: useFetch + composable + разметка
└── stores/auth.ts
server/                  # сервер (только server-код)
├── api/                 # тонкие HTTP-адаптеры (без SQL)
├── services/            # бизнес-логика доменов
├── auth/session.ts      # сессии, requireUser/requireRole
└── db/ (pool, schema.sql, helpers)  # доступ к данным
shared/                  # чистый общий код (без Vue/Nitro)
├── types/               # доменные типы
└── utils/               # правила переходов, Zod-схемы, статьи, форматирование
layers/admin/            # Nuxt Layer: административная часть
tests/
├── unit/                # vitest: правила, схемы, composables, архитектурные границы
├── integration/         # сквозные API-тесты
└── e2e/                 # Playwright-сценарии
scripts/ (seed.mjs, dev-db.mjs, e2e.mjs)
```
