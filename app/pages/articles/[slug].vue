<script setup lang="ts">
// Статья базы знаний. Несуществующий slug → настоящий HTTP 404 (fatal error).
import { findArticle } from '#shared/utils/articles'

definePageMeta({ layout: 'public', public: true })

const route = useRoute()
const slug = String(route.params.slug)
const article = findArticle(slug)

// createError до рендера: сервер отдаст 404 и кастомную страницу ошибки
if (!article) {
  throw createError({ statusCode: 404, statusMessage: 'Статья не найдена', fatal: true })
}

useSeo({
  title: `${article.title} — WorkFlow`,
  description: article.description,
  path: `/articles/${article.slug}`,
  image: article.image,
  type: 'article',
})
</script>

<template>
  <article class="mx-auto max-w-3xl">
    <NuxtLink to="/articles" class="inline-flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-500">
      ← Все статьи
    </NuxtLink>

    <h1 class="mt-4 text-3xl font-bold">{{ article.title }}</h1>
    <p class="mt-2 text-sm text-slate-400">{{ article.date }} · {{ article.readingTime }} чтения</p>

    <img
      :src="article.image"
      :alt="`Обложка статьи: ${article.title}`"
      width="1200"
      height="630"
      decoding="async"
      class="mt-6 w-full rounded-2xl border border-slate-200"
    />

    <div class="mt-6 flex flex-col gap-4 leading-relaxed text-slate-700">
      <p v-for="(paragraph, i) in article.content" :key="i">{{ paragraph }}</p>
    </div>
  </article>
</template>
