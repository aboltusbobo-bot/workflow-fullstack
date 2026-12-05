// Стор авторизации (app state): текущий пользователь сессии

import { defineStore } from 'pinia'
import type { SessionUser } from '#shared/types'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<SessionUser | null>(null)
  const loaded = ref(false)

  async function fetchSession() {
    try {
      // на сервере (SSR) пробрасываем cookies запроса, иначе сессия теряется при прямом заходе по ссылке
      const fetcher = import.meta.server ? useRequestFetch() : $fetch
      const res = await fetcher<{ user: SessionUser | null }>('/api/auth/session')
      user.value = res.user
    } catch {
      user.value = null
    } finally {
      loaded.value = true
    }
  }

  async function login(email: string, password: string) {
    const res = await $fetch<{ user: SessionUser }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    user.value = res.user
  }

  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' })
    user.value = null
    // сбрасываем кеш useFetch — иначе после выхода приватные данные
    // могут остаться на страницах и показаться следующему пользователю
    await clearNuxtData()
  }

  return { user, loaded, fetchSession, login, logout }
})
