<script setup lang="ts">
import type { Role, UserListItem } from '#shared/types'
import { ROLE_LABELS, ROLES } from '#shared/transitions'

const auth = useAuthStore()
const error = ref('')
const info = ref('')

const { data, refresh } = await useFetch<{ users: UserListItem[] }>('/api/users', {
  // список полный только для admin/operator; страница админская
})
const users = computed(() => data.value?.users ?? [])

function showError(err: unknown) {
  const e = err as { data?: { statusMessage?: string } }
  error.value = e?.data?.statusMessage ?? 'Операция не выполнена'
  setTimeout(() => (error.value = ''), 5000)
}

async function toggleActive(user: UserListItem) {
  try {
    await $fetch(`/api/users/${user.id}`, { method: 'PATCH', body: { active: !user.active } })
    info.value = user.active ? `Пользователь ${user.name} деактивирован` : `Пользователь ${user.name} активирован`
    setTimeout(() => (info.value = ''), 3000)
    await refresh()
  } catch (err) {
    showError(err)
  }
}

async function changeRole(user: UserListItem, event: Event) {
  const role = (event.target as HTMLSelectElement).value as Role
  try {
    await $fetch(`/api/users/${user.id}`, { method: 'PATCH', body: { role } })
    await refresh()
  } catch (err) {
    showError(err)
    await refresh()
  }
}
</script>

<template>
  <section>
    <div v-if="auth.user?.role !== 'admin'" class="mt-16 text-center text-slate-500">
      Страница доступна только администратору
    </div>

    <template v-else>
      <h1 class="text-xl font-bold">Пользователи</h1>
      <p class="mt-0.5 text-sm text-slate-500">
        Активация, деактивация и роли. Деактивированный пользователь теряет все сессии и не может быть назначен исполнителем.
      </p>

      <p v-if="error" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
      <p v-if="info" class="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{{ info }}</p>

      <div class="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-slate-100 text-left text-xs text-slate-400">
              <th class="px-4 py-3 font-medium">Имя</th>
              <th class="px-4 py-3 font-medium">Email</th>
              <th class="px-4 py-3 font-medium">Роль</th>
              <th class="px-4 py-3 font-medium">Статус</th>
              <th class="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in users" :key="user.id" class="border-b border-slate-50 last:border-0" :class="{ 'opacity-50': !user.active }">
              <td class="px-4 py-3 font-medium">{{ user.name }}</td>
              <td class="px-4 py-3 text-slate-500">{{ user.email }}</td>
              <td class="px-4 py-3">
                <select
                  :value="user.role"
                  class="cursor-pointer rounded-md border border-slate-200 px-2 py-1 text-xs"
                  @change="changeRole(user, $event)"
                >
                  <option v-for="role in ROLES" :key="role" :value="role">{{ ROLE_LABELS[role] }}</option>
                </select>
              </td>
              <td class="px-4 py-3">
                <span
                  class="rounded-full px-2 py-0.5 text-xs font-medium"
                  :class="user.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'"
                >
                  {{ user.active ? 'Активен' : 'Деактивирован' }}
                </span>
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  type="button"
                  class="cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium"
                  :class="user.active
                    ? 'border-red-200 text-red-700 hover:bg-red-50'
                    : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'"
                  :disabled="user.id === auth.user?.id"
                  @click="toggleActive(user)"
                >
                  {{ user.active ? 'Деактивировать' : 'Активировать' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>
