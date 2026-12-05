<script setup lang="ts">
// Центр помощи: навигация по базе знаний и контакты поддержки.
definePageMeta({ layout: 'public', public: true })

useSeo({
  title: 'Центр помощи — WorkFlow',
  description: 'Центр помощи WorkFlow: инструкции по заявкам, ролям и статусам, контакты поддержки.',
  path: '/help',
})

const sections = [
  {
    title: 'Начало работы',
    text: 'Как создать первую заявку, какие поля важны и как работает валидация формы.',
    href: '/articles/kak-sozdat-zayavku',
  },
  {
    title: 'Статусы и процессы',
    text: 'Матрица переходов: кто берёт в работу, кто проверяет и кто закрывает заявку.',
    href: '/articles/statusy-i-perehody',
  },
  {
    title: 'Роли и доступ',
    text: 'Клиент, агент, оператор, администратор — кто что видит и что может менять.',
    href: '/articles/roli-v-workflow',
  },
  {
    title: 'Безопасность',
    text: 'Как защищены пароли и сессии и почему чужие заявки недоступны.',
    href: '/articles/bezopasnost-dannyh',
  },
]
</script>

<template>
  <div>
    <h1 class="text-3xl font-bold">Центр помощи</h1>
    <p class="mt-2 text-slate-600">
      Инструкции и ответы по работе с WorkFlow. Выберите раздел или посмотрите
      <NuxtLink to="/faq" class="text-indigo-600 hover:text-indigo-500">частые вопросы</NuxtLink>.
    </p>

    <div class="mt-8 grid gap-4 sm:grid-cols-2">
      <NuxtLink
        v-for="s in sections"
        :key="s.href"
        :to="s.href"
        class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
      >
        <h2 class="font-semibold">{{ s.title }}</h2>
        <p class="mt-2 text-sm text-slate-600">{{ s.text }}</p>
        <span class="mt-3 inline-block text-sm font-medium text-indigo-600">Читать →</span>
      </NuxtLink>
    </div>

    <section class="mt-10 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 class="font-semibold">Не нашли ответ?</h2>
      <p class="mt-2 text-sm text-slate-600">
        Напишите в поддержку: <a href="mailto:support@wf.local" class="text-indigo-600 hover:text-indigo-500">support@wf.local</a>
        — отвечаем в рабочие дни с 09:00 до 18:00 (Новосибирск, UTC+7).
      </p>
    </section>
  </div>
</template>
