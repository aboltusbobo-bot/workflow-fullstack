// Домен users: список пользователей и операции над ними.
// loadStaff — справочник исполнителей для страницы заявки (только на клиенте:
// при SSR нет cookie сессии). updateUser — административные действия (admin).

import type { Role, UserListItem } from '#shared/types'

export function useUsers() {
  const staff = ref<UserListItem[]>([])
  const staffLoaded = ref(false)

  async function loadStaff() {
    if (staffLoaded.value) return
    staffLoaded.value = true
    try {
      const res = await $fetch<{ users: UserListItem[] }>('/api/users')
      staff.value = res.users
    } catch {
      // список недоступен (например, роль client) — селект исполнителя просто не появится
      staff.value = []
    }
  }

  /** Активация/деактивация или смена роли. Только admin — сервер проверяет */
  async function updateUser(id: number, body: { active?: boolean; role?: Role }) {
    await $fetch(`/api/users/${id}`, { method: 'PATCH', body })
  }

  return { staff, loadStaff, updateUser }
}
