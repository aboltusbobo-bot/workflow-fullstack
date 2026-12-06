<script setup lang="ts">
// Приватный layout: шапка с пользователем и навигацией кабинета
import { ROLE_LABELS } from '#shared/utils/transitions'

const auth = useAuthStore()
const notifications = useNotifications()

// счётчик непрочитанных: при входе в кабинет + раз в минуту
onMounted(() => {
  notifications.refresh()
  notifications.startPolling()
})
onUnmounted(() => notifications.stopPolling())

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
            <template v-if="auth.user.role === 'admin'">
              <NuxtLink to="/admin/users" class="text-slate-600 hover:text-indigo-600">Пользователи</NuxtLink>
              <NuxtLink to="/admin/sla" class="text-slate-600 hover:text-indigo-600">SLA</NuxtLink>
              <NuxtLink to="/admin/analytics" class="text-slate-600 hover:text-indigo-600">Аналитика</NuxtLink>
            </template>
          </nav>
        </div>

        <div class="flex items-center gap-3">
          <NuxtLink
            to="/app/notifications"
            class="relative cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-50 hover:text-indigo-600"
            aria-label="Уведомления"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="h-5 w-5">
              <path d="M10 2a4 4 0 0 0-4 4v2.2c0 .45-.18.88-.5 1.2L4.2 10.7A1 1 0 0 0 5 12.3h10a1 1 0 0 0 .8-1.6l-1.3-1.3a1.7 1.7 0 0 1-.5-1.2V6a4 4 0 0 0-4-4Zm-2.2 12a2.2 2.2 0 1 0 4.4 0H7.8Z" />
            </svg>
            <span
              v-if="notifications.unread.value"
              class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white"
            >
              {{ notifications.unread.value }}
            </span>
          </NuxtLink>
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
