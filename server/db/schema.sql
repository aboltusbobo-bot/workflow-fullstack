-- Схема основных сущностей WorkFlow (PostgreSQL)

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('client', 'operator', 'agent', 'admin')),
  password_hash TEXT NOT NULL,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customers (
  id      SERIAL PRIMARY KEY,
  name    TEXT NOT NULL,
  company TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS requests (
  id          SERIAL PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'new'
              CHECK (status IN ('new', 'in_progress', 'review', 'done', 'cancelled')),
  priority    TEXT NOT NULL DEFAULT 'medium'
              CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  author_id   INTEGER NOT NULL REFERENCES users(id),
  assignee_id INTEGER REFERENCES users(id),
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_requests_author   ON requests(author_id);
CREATE INDEX IF NOT EXISTS idx_requests_assignee ON requests(assignee_id);
CREATE INDEX IF NOT EXISTS idx_requests_status   ON requests(status);

CREATE TABLE IF NOT EXISTS comments (
  id         SERIAL PRIMARY KEY,
  request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  author_id  INTEGER NOT NULL REFERENCES users(id),
  text       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comments_request ON comments(request_id);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- ===== Задание 8: SLA, эскалация, вложения, уведомления =====

-- Настраиваемый SLA (в часах) для каждого приоритета — редактируется админом
CREATE TABLE IF NOT EXISTS sla_settings (
  priority TEXT PRIMARY KEY CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  hours    INTEGER NOT NULL CHECK (hours > 0 AND hours <= 720)
);

INSERT INTO sla_settings (priority, hours) VALUES
  ('critical', 4), ('high', 8), ('medium', 24), ('low', 72)
ON CONFLICT (priority) DO NOTHING;

-- Эскалация: обязательная причина и момент времени
ALTER TABLE requests ADD COLUMN IF NOT EXISTS escalation_reason TEXT;
ALTER TABLE requests ADD COLUMN IF NOT EXISTS escalated_at TIMESTAMPTZ;

-- Новый статус escalated: пересоздаём CHECK идемпотентно (миграция существующих БД)
ALTER TABLE requests DROP CONSTRAINT IF EXISTS requests_status_check;
ALTER TABLE requests ADD CONSTRAINT requests_status_check
  CHECK (status IN ('new', 'in_progress', 'review', 'done', 'cancelled', 'escalated'));

-- Вложения к заявкам (файл хранится в BYTEA, лимиты проверяются в сервисе)
CREATE TABLE IF NOT EXISTS attachments (
  id          SERIAL PRIMARY KEY,
  request_id  INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  uploader_id INTEGER NOT NULL REFERENCES users(id),
  filename    TEXT NOT NULL,
  mime        TEXT NOT NULL,
  size        INTEGER NOT NULL,
  data        BYTEA NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attachments_request ON attachments(request_id);

-- Уведомления: назначение, эскалация, приближение SLA
CREATE TABLE IF NOT EXISTS notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id INTEGER REFERENCES requests(id) ON DELETE CASCADE,
  type       TEXT NOT NULL CHECK (type IN ('assigned', 'escalated', 'sla_approaching')),
  text       TEXT NOT NULL,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read_at);

-- SLA-уведомление создаётся один раз на заявку и пользователя (идемпотентность)
CREATE UNIQUE INDEX IF NOT EXISTS uniq_notifications_sla
  ON notifications(user_id, request_id, type) WHERE type = 'sla_approaching';
