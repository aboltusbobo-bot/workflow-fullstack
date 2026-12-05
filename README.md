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

Сервер проверяет права **на каждой** защищённой операции — сокрытие кнопок в UI лишь отражение серверных правил (`shared/transitions.ts`).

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

## Проверка

`scripts/api-test.mjs` — 23 сквозных API-теста: авторизация, видимость по ролям, запрет чужих заявок, переходы статусов, деактивированный исполнитель, админские запреты для агента, комментарии, logout. На момент сдачи все проходят.

## Структура

```
app/                     # клиент (только app-код)
├── middleware/auth.global.ts
├── pages/ (login, index, requests/[id], admin/users)
└── stores/auth.ts
server/                  # сервер (только server-код)
├── api/ (auth, requests, users, customers, categories)
├── auth/session.ts      # сессии, requireUser/requireRole
└── db/ (pool, schema.sql, helpers)
shared/                  # общее: типы, константы, правила переходов, Zod-схемы
scripts/ (seed.mjs, dev-db.mjs, api-test.mjs)
```
