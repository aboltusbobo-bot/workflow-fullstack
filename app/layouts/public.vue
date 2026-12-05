<script setup lang="ts">
// Публичный layout: лёгкая шапка и подвал для гостевых страниц.
// Не зависит от сессии — страницы можно пререндерить в статику.
const year = new Date().getUTCFullYear()
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <header class="border-b border-slate-200 bg-white">
      <div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <NuxtLink to="/" class="flex items-center gap-2.5">
          <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 font-bold text-white">W</span>
          <span class="font-bold">WorkFlow</span>
        </NuxtLink>
        <nav class="flex items-center gap-4 text-sm">
          <NuxtLink to="/articles" class="text-slate-600 hover:text-indigo-600">Статьи</NuxtLink>
          <NuxtLink to="/faq" class="text-slate-600 hover:text-indigo-600">FAQ</NuxtLink>
          <NuxtLink to="/help" class="text-slate-600 hover:text-indigo-600">Помощь</NuxtLink>
          <NuxtLink
            to="/login"
            class="rounded-lg bg-indigo-600 px-4 py-1.5 font-medium text-white hover:bg-indigo-500"
          >
            Войти
          </NuxtLink>
        </nav>
      </div>
    </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
      <slot />
    </main>

    <footer class="border-t border-slate-200 bg-white">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-400">
        <span>© {{ year }} WorkFlow — система заявок для команд</span>
        <span>
          <NuxtLink to="/articles" class="hover:text-indigo-600">База знаний</NuxtLink>
          ·
          <NuxtLink to="/help" class="hover:text-indigo-600">Центр помощи</NuxtLink>
        </span>
      </div>
    </footer>
  </div>
</template>
