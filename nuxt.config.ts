import tailwindcss from '@tailwindcss/vite'
import { ARTICLES } from './shared/utils/articles'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@pinia/nuxt'],
  // Административная часть вынесена в Nuxt Layer (см. docs/ARCHITECTURE.md, ADR-3)
  extends: ['./layers/admin'],
  // Composables доменов (app/features/<домен>/composables) — автоимпорт
  imports: {
    dirs: [
      'features/requests/composables',
      'features/comments/composables',
      'features/users/composables',
      'features/customers/composables',
      'features/auth/composables',
      'features/notifications/composables',
      'features/attachments/composables',
    ],
  },
  css: ['~/assets/css/main.css'],
  devtools: { enabled: false },
  vite: {
    plugins: [tailwindcss()],
  },
  typescript: {
    typeCheck: true,
  },
  nitro: {
    prerender: {
      // динамические страницы статей — явно, чтобы всегда попали в статику
      routes: ['/', '/faq', '/help', '/articles', ...ARTICLES.map((a) => `/articles/${a.slug}`)],
    },
  },
  runtimeConfig: {
    public: {
      // базовый URL сайта для canonical/OG/sitemap (в проде переопределяется NUXT_PUBLIC_SITE_URL)
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
    },
  },
  routeRules: {
    // Публичные страницы — статика (prerender): мгновенная отдача CDN/сервером,
    // полный содержательный HTML в первом ответе, минимум работы в рантайме.
    '/': { prerender: true },
    '/faq': { prerender: true },
    '/help': { prerender: true },
    '/articles': { prerender: true },
    '/articles/**': { prerender: true },
    // Приватный кабинет — SSR: данные сессионные, кешировать нельзя.
    '/app': { ssr: true },
    '/requests/**': { ssr: true },
    '/admin/**': { ssr: true },
    '/login': { ssr: true },
  },
})
