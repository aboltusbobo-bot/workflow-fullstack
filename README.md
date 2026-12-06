# WorkFlow — система заявок с SLA, эскалациями и аналитикой

Full-stack тикет-система: клиенты создают заявки, операторы распределяют,
агенты исполняют, администратор управляет SLA, пользователями и смотрит
аналитику. Nuxt 4 + Nitro + PostgreSQL.

![Лендинг](docs/screenshots/01-landing.png)

## Проблема

Малой команде поддержки нужен рабочий инструмент заявок без перегруза
enterprise-систем: роли и видимость, контролируемый workflow статусов,
сроки реакции (SLA), эскалации с причиной, вложения и уведомления —
плюс понятная админка и воспроизводимый запуск «из коробки».

## Решение

- **Роли и видимость**: client / agent / operator / admin. Клиент видит только
  свои заявки, агент — назначенные, оператор и админ — все. Каждая проверка
  выполняется на сервере; чужая заявка отдаёт 404.
- **Контролируемый workflow**: переходы статусов (`new → in_progress → review →
  done`, отмена, эскалация) описаны декларативной матрицей в `shared/` —
  сервер проверяет каждый переход, UI показывает только разрешённые действия.
- **SLA по приоритетам**: настраивается админом; дедлайн на карточке заявки,
  уведомление при приближении (80% времени), сводка соблюдения в аналитике.
- **Эскалации с обязательной причиной**, **вложения** (5 МБ, до 10 файлов,
  PNG/JPEG/WebP/PDF/TXT), **in-app уведомления** о назначении, эскалации и SLA.
- **Публичная часть** (лендинг, FAQ, база знаний) — статический пререндер с
  SEO-метаданными; кабинет — SSR.

## Стек

Nuxt 4 (Vue 3, TS) · Nitro (API) · PostgreSQL · Pinia · Tailwind CSS 4 ·
Zod · Vitest · Playwright · Docker

## Запуск

### Docker (рекомендуется)

```bash
docker compose up --build   # приложение + PostgreSQL + автосид
# http://localhost:3000
```

### Локально (без Docker)

```bash
npm install
node scripts/dev-db.mjs     # embedded PostgreSQL на порту 5544, схема + seed
npm run dev                 # http://localhost:3000
```

Конфигурация — через переменные окружения, см. `.env.example`.
Секретов в репозитории нет; seed-пароли — демо, для разработки.

### Демо-аккаунты (вымышленные персоны)

| Роль | Email | Пароль |
|---|---|---|
| Клиент | client@wf.local | client123 |
| Оператор | operator@wf.local | operator123 |
| Агент | agent@wf.local | agent123 |
| Админ | admin@wf.local | admin123 |

**5-минутный демо-сценарий по всем функциям: [docs/DEMO.md](docs/DEMO.md).**

## Скриншоты

| Список заявок | Эскалированная заявка (SLA, причина, вложения) |
|---|---|
| ![Заявки](docs/screenshots/02-requests.png) | ![Заявка](docs/screenshots/03-request-escalated.png) |

| Уведомления | Настройка SLA | Аналитика |
|---|---|---|
| ![Уведомления](docs/screenshots/04-notifications.png) | ![SLA](docs/screenshots/05-admin-sla.png) | ![Аналитика](docs/screenshots/06-admin-analytics.png) |

## Архитектура

Слои: тонкие страницы → доменные composables (`app/features/*`) → HTTP →
тонкие API-адаптеры → сервисы (`server/services/*`) → доступ к данным.
Общий код (`shared/types`, `shared/utils`) не зависит от Vue/Nitro.
Правила зависимостей проверяются автотестом.
Подробно: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (диаграмма + ADR),
компромиссы: [docs/TRADEOFFS.md](docs/TRADEOFFS.md).

## Тестирование и CI

| Уровень | Команда | Покрытие |
|---|---|---|
| Unit | `npx vitest run` | 65 тестов: переходы, валидация, SLA, вложения, архитектурные границы |
| Integration | `node tests/integration/api.spec.mjs` | 61 API-тест: роли, статусы, SLA, эскалация, вложения, уведомления |
| SEO | `node tests/integration/seo.spec.mjs` | 34 теста: мета, canonical, OG, sitemap, 404 |
| E2E | `node scripts/e2e.mjs` | 15 сценариев Playwright: полный цикл, регрессии, эскалация, вложения, keyboard-only |

CI — GitHub Actions (`.github/workflows/ci.yml`): unit → build с typeCheck →
integration → E2E на каждый push в main. Найденные баги и их регрессии — в
[BUGS.md](BUGS.md).

## Производительность

Публичные страницы — статика: TTFB 0,8–25 мс (baseline был 12–1300 мс),
изображения WebP + lazy loading (8,9 МБ → 29 КБ на `/articles`).
Метрики и методика: [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

## Документация

- [docs/DEMO.md](docs/DEMO.md) — демо-сценарий
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — слои, правила, ADR
- [docs/TRADEOFFS.md](docs/TRADEOFFS.md) — компромиссы и сложные места
- [docs/PERFORMANCE.md](docs/PERFORMANCE.md) — метрики
- [AI_USED.md](AI_USED.md) — как в проекте применялся ИИ
- [BUGS.md](BUGS.md) — найденные баги и регрессионные тесты
