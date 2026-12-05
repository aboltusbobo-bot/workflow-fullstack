<script setup lang="ts">
// /login — публичная страница (иначе guard уйдёт в бесконечный редирект на саму себя)
definePageMeta({ layout: 'public', public: true })

const auth = useAuthStore()

const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await auth.login(email.value, password.value)
    await navigateTo('/app')
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    error.value = e?.data?.statusMessage ?? 'Не удалось войти'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex min-h-[70vh] items-center justify-center">
    <div class="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div class="flex items-center gap-2.5">
        <span class="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600 text-lg font-bold text-white">W</span>
        <div>
          <h1 class="text-lg font-bold">WorkFlow</h1>
          <p class="text-xs text-slate-500">Вход в систему заявок</p>
        </div>
      </div>

      <form class="mt-5 grid gap-3" @submit.prevent="submit">
        <label class="grid gap-1 text-sm">
          <span class="text-slate-600">Email</span>
          <input
            v-model="email"
            type="email"
            required
            autocomplete="email"
            placeholder="client@wf.local"
            class="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label class="grid gap-1 text-sm">
          <span class="text-slate-600">Пароль</span>
          <input
            v-model="password"
            type="password"
            required
            autocomplete="current-password"
            class="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>

        <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>

        <button
          type="submit"
          :disabled="loading"
          class="cursor-pointer rounded-lg bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {{ loading ? 'Входим…' : 'Войти' }}
        </button>
      </form>

      <div class="mt-5 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
        <p class="font-medium text-slate-600">Демо-доступы:</p>
        <p>client@wf.local / client123 — клиент</p>
        <p>agent@wf.local / agent123 — агент</p>
        <p>operator@wf.local / operator123 — оператор</p>
        <p>admin@wf.local / admin123 — администратор</p>
      </div>
    </div>
  </div>
</template>
