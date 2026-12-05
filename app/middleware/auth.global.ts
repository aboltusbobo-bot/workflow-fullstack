// Глобальный guard: публичные страницы (meta.public) доступны всем,
// остальные — только после авторизации. Авторизованных с /login — в кабинет.

export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore()
  if (!auth.loaded) await auth.fetchSession()

  if (auth.user && to.path === '/login') return navigateTo('/app')

  if (to.meta.public) return // landing, faq, help, статьи — для всех
  if (!auth.user) return navigateTo('/login')
})
