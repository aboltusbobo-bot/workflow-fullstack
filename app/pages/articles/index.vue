<script setup lang="ts">
// Список статей базы знаний. Контент из shared/articles.ts — рендерится на сервере.
import { ARTICLES } from '#shared/utils/articles'

definePageMeta({ layout: 'public', public: true })

useSeo({
  title: 'База знаний — WorkFlow',
  description: 'Статьи о WorkFlow: создание заявок, статусы и роли, безопасность данных.',
  path: '/articles',
})
</script>

<template>
  <div>
    <h1 class="text-3xl font-bold">База знаний</h1>
    <p class="mt-2 text-slate-600">Инструкции и разборы: как устроен WorkFlow и как им пользоваться.</p>

    <div class="mt-8 grid gap-4 sm:grid-cols-2">
      <NuxtLink
        v-for="a in ARTICLES"
        :key="a.slug"
        :to="`/articles/${a.slug}`"
        class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
      >
        <!-- обложки статей ниже первого экрана — lazy loading -->
        <img
          :src="a.image"
          :alt="`Обложка статьи: ${a.title}`"
          width="1200"
          height="630"
          loading="lazy"
          decoding="async"
          class="aspect-[1200/630] w-full object-cover"
        />
        <div class="p-5">
          <p class="text-xs text-slate-400">{{ a.date }} · {{ a.readingTime }}</p>
          <h2 class="mt-1 font-semibold">{{ a.title }}</h2>
          <p class="mt-2 text-sm text-slate-600">{{ a.description }}</p>
        </div>
      </NuxtLink>
    </div>
  </div>
</template>
