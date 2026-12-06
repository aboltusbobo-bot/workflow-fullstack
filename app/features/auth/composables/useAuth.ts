// Домен auth: доступ к сессии и производные проверки ролей.
// Тонкий фасад над auth-стором — страницы не читают store напрямую.

export function useAuth() {
  const store = useAuthStore()

  const user = computed(() => store.user)
  const role = computed(() => store.user?.role ?? null)

  /** operator и admin: управление заявками, назначение исполнителей */
  const isOperator = computed(() => role.value === 'operator' || role.value === 'admin')
  const isAdmin = computed(() => role.value === 'admin')

  return {
    user,
    role,
    isOperator,
    isAdmin,
    login: store.login,
    logout: store.logout,
    fetchSession: store.fetchSession,
  }
}
