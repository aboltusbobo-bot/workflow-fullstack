<script setup lang="ts">
// Публичный лендинг. SSR-first, пререндерится в статику (routeRules).
definePageMeta({ layout: 'public', public: true })

useSeo({
  title: 'WorkFlow — система заявок для команд',
  description: 'WorkFlow помогает командам принимать, назначать и закрывать заявки: роли клиентов, агентов и операторов, прозрачные статусы и полная история по каждой задаче.',
  path: '/',
  image: '/img/hero.webp',
})

const features = [
  {
    title: 'Прозрачные статусы',
    text: '«Новая → В работе → На проверке → Выполнена»: каждый переход проверяется сервером, лишних кнопок в интерфейсе нет.',
  },
  {
    title: 'Роли и права',
    text: 'Клиент видит свои заявки, агент — назначенные, оператор — все. Администратор управляет пользователями.',
  },
  {
    title: 'История и комментарии',
    text: 'Вся переписка по заявке хранится в одном месте — ничего не теряется в почте и мессенджерах.',
  },
  {
    title: 'Безопасность',
    text: 'Сессии с httpOnly-cookie, scrypt-хеши паролей, чужие заявки не существуют для посторонних — буквально.',
  },
]

const steps = [
  { n: '01', title: 'Создайте заявку', text: 'Название, описание, приоритет — валидация не даст отправить пустышку.' },
  { n: '02', title: 'Оператор назначит исполнителя', text: 'Заявка попадает агенту, который берёт её в работу.' },
  { n: '03', title: 'Проверка и закрытие', text: 'Результат проходит проверку оператором, заявка закрывается.' },
]
</script>

<template>
  <div>
    <!-- Hero -->
    <section class="grid items-center gap-8 lg:grid-cols-2">
      <div>
        <h1 class="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Заявки под контролем — от создания до закрытия
        </h1>
        <p class="mt-4 text-lg text-slate-600">
          WorkFlow — сервис заявок для внутренних команд и заказчиков: роли, статусы,
          комментарии и полная история каждой задачи.
        </p>
        <div class="mt-6 flex gap-3">
          <NuxtLink
            to="/login"
            class="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Войти в кабинет
          </NuxtLink>
          <NuxtLink
            to="/articles"
            class="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Читать базу знаний
          </NuxtLink>
        </div>
      </div>
      <!-- hero-изображение грузим сразу и в первую очередь: это LCP-элемент -->
      <img
        src="/img/hero.webp"
        alt="Иллюстрация: канбан-доска заявок WorkFlow со статусами"
        width="1600"
        height="900"
        fetchpriority="high"
        decoding="async"
        class="w-full rounded-2xl border border-slate-200 shadow-sm"
      />
    </section>

    <!-- Преимущества -->
    <section class="mt-16">
      <h2 class="text-2xl font-bold">Почему WorkFlow</h2>
      <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article
          v-for="f in features"
          :key="f.title"
          class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h3 class="font-semibold">{{ f.title }}</h3>
          <p class="mt-2 text-sm text-slate-600">{{ f.text }}</p>
        </article>
      </div>
    </section>

    <!-- Как это работает -->
    <section class="mt-16 grid items-center gap-8 lg:grid-cols-2">
      <!-- изображение ниже первого экрана — lazy loading -->
      <img
        src="/img/steps.webp"
        alt="Иллюстрация: три шага работы с заявкой"
        width="1200"
        height="675"
        loading="lazy"
        decoding="async"
        class="w-full rounded-2xl border border-slate-200 shadow-sm"
      />
      <div>
        <h2 class="text-2xl font-bold">Как это работает</h2>
        <ol class="mt-6 flex flex-col gap-5">
          <li v-for="s in steps" :key="s.n" class="flex gap-4">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-sm font-bold text-indigo-600">{{ s.n }}</span>
            <div>
              <h3 class="font-semibold">{{ s.title }}</h3>
              <p class="mt-1 text-sm text-slate-600">{{ s.text }}</p>
            </div>
          </li>
        </ol>
      </div>
    </section>

    <!-- CTA -->
    <section class="mt-16 rounded-2xl bg-indigo-600 px-6 py-10 text-center text-white">
      <h2 class="text-2xl font-bold">Готовы навести порядок в заявках?</h2>
      <p class="mx-auto mt-2 max-w-xl text-indigo-100">
        Войдите под демо-учётной записью и посмотрите, как устроен рабочий кабинет.
      </p>
      <NuxtLink
        to="/login"
        class="mt-6 inline-block rounded-lg bg-white px-6 py-2.5 text-sm font-medium text-indigo-700 hover:bg-indigo-50"
      >
        Перейти ко входу
      </NuxtLink>
    </section>
  </div>
</template>
