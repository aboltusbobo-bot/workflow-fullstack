<script setup lang="ts">
// Приватный layout: шапка с пользователем и навигацией кабинета
import { ROLE_LABELS } from '#shared/utils/transitions'

const auth = useAuthStore()

async function onLogout() {
  await auth.logout()
  await navigateTo('/')
}
</script>

<template>
  <div class="min-h-dvh">
    <header v-if="auth.user" class="border-b border-slate-200 bg-white">
      <div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div class="flex items-center gap-6">
          <NuxtLink to="/app" class="flex items-center gap-2.5">
            <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 font-bold text-white">W</span>
            <span class="font-bold">WorkFlow</span>
          </NuxtLink>
          <nav class="flex items-center gap-4 text-sm">
            <NuxtLink to="/app" class="text-slate-600 hover:text-indigo-600">Заявки</NuxtLink>
            <NuxtLink
              v-if="auth.user.role === 'admin'"
              to="/admin/users"
              class="text-slate-600 hover:text-indigo-600"
            >
              Пользователи
            </NuxtLink>
          </nav>
        </div>

        <div class="flex items-center gap-3">
          <div class="text-right">
            <p class="text-sm leading-tight font-medium">{{ auth.user.name }}</p>
            <p class="text-xs leading-tight text-slate-500">{{ ROLE_LABELS[auth.user.role] }}</p>
          </div>
          <button
            type="button"
            class="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
            @click="onLogout"
          >
            Выйти
          </button>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl px-4 py-6">
      <slot />
    </main>
  </div>
</template>
