# Production-образ WorkFlow (Nuxt 4 + Nitro, node-server preset)

# --- стадия сборки ---
FROM node:24-alpine AS build
WORKDIR /app

# сначала только манифесты — слой кешируется, пока не меняются зависимости
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY . .
# postinstall (nuxt prepare) пропущен при ci — выполняем явно перед сборкой
RUN npx nuxt prepare && npm run build

# --- стадия рантайма ---
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production

# pg нужен seed-скрипту в рантайме (сам сервер собран в .output и самодостаточен)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY --from=build /app/.output ./.output
COPY server/db/schema.sql ./server/db/schema.sql
COPY scripts/seed.mjs ./scripts/seed.mjs
COPY scripts/docker-entrypoint.mjs ./scripts/docker-entrypoint.mjs

EXPOSE 3000
# entrypoint: ждёт PostgreSQL, применяет схему и seed (идемпотентно), стартует сервер
CMD ["node", "scripts/docker-entrypoint.mjs"]
