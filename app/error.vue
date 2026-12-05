<script setup lang="ts">
// Кастомная страница ошибок: 404 для несуществующих статей/заявок и прочих путей.
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const is404 = computed(() => props.error.statusCode === 404)

useSeoMeta({
  title: is404.value ? 'Страница не найдена — WorkFlow' : 'Ошибка — WorkFlow',
  robots: 'noindex',
})
</script>

<template>
  <NuxtLayout name="public">
    <div class="py-16 text-center">
      <p class="text-6xl font-bold text-indigo-600">{{ error.statusCode }}</p>
      <h1 class="mt-4 text-2xl font-bold">
        {{ is404 ? 'Страница не найдена' : 'Что-то пошло не так' }}
      </h1>
      <p class="mx-auto mt-3 max-w-md text-slate-600">
        {{ is404
          ? 'Такой страницы, статьи или заявки не существует — или у вас нет к ней доступа.'
          : error.statusMessage || 'Попробуйте обновить страницу чуть позже.' }}
      </p>
      <div class="mt-6 flex justify-center gap-3">
        <NuxtLink
          to="/"
          class="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500"
          @click="() => clearError()"
        >
          На главную
        </NuxtLink>
        <NuxtLink
          to="/articles"
          class="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          @click="() => clearError()"
        >
          В базу знаний
        </NuxtLink>
      </div>
    </div>
  </NuxtLayout>
</template>
