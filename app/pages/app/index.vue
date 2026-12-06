<script setup lang="ts">
import { PRIORITY_LABELS, STATUS_LABELS } from '#shared/utils/transitions'

// Вся оркестрация списка и формы создания — в домене requests (useRequestsList)
const {
  filters, searchInput, setFilter, onSearchInput,
  requests, loading,
  creating, form, formError, createPending, openCreate, submitCreate,
  customers, categories,
} = useRequestsList()
</script>

<template>
  <section>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold">Заявки</h1>
        <p class="mt-0.5 text-sm text-slate-500">
          Показаны только те заявки, к которым у вас есть доступ по роли
        </p>
      </div>
      <button
        type="button"
        class="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        @click="openCreate"
      >
        + Новая заявка
      </button>
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-2">
      <input
        v-model="searchInput"
        type="search"
        aria-label="Поиск заявок"
        placeholder="Поиск по номеру, названию, описанию…"
        class="w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
        @input="onSearchInput"
      />
      <button
        v-for="(label, key) in { all: 'Все', ...STATUS_LABELS }"
        :key="key"
        type="button"
        class="cursor-pointer rounded-full border px-3 py-1 text-sm transition-colors"
        :class="filters.status === key ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white hover:bg-slate-50'"
        @click="setFilter({ status: key })"
      >
        {{ label }}
      </button>
    </div>

    <div v-if="loading && requests.length === 0" class="mt-16 text-center text-slate-500">Загружаем…</div>

    <div v-else-if="requests.length === 0" class="mt-16 text-center text-slate-500">
      По выбранным фильтрам заявок не найдено
    </div>

    <div v-else class="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      <NuxtLink
        v-for="request in requests"
        :key="request.id"
        :to="`/requests/${request.id}`"
        class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
      >
        <div class="flex items-center gap-2">
          <span class="text-xs font-semibold text-slate-400">{{ request.code }}</span>
          <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="STATUS_BADGE_CLASSES[request.status]">
            {{ STATUS_LABELS[request.status] }}
          </span>
        </div>
        <h3 class="mt-1 truncate font-semibold">{{ request.title }}</h3>
        <p class="mt-1 line-clamp-2 text-sm text-slate-500">{{ request.description }}</p>
        <div class="mt-3 flex items-center justify-between text-xs text-slate-400">
          <span>Приоритет: {{ PRIORITY_LABELS[request.priority] }}</span>
          <span>{{ request.assigneeName ?? 'Не назначена' }}</span>
        </div>
      </NuxtLink>
    </div>

    <!-- Создание заявки -->
    <div v-if="creating" class="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-label="Новая заявка" @click.self="creating = false" @keydown.esc="creating = false">
      <div class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <h2 class="text-lg font-bold">Новая заявка</h2>
        <form class="mt-4 grid gap-3" @submit.prevent="submitCreate">
          <label class="grid gap-1 text-sm">
            <span class="text-slate-600">Название</span>
            <input v-model="form.title" required minlength="3" class="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <label class="grid gap-1 text-sm">
            <span class="text-slate-600">Описание</span>
            <textarea v-model="form.description" required minlength="10" rows="3" class="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <div class="grid grid-cols-3 gap-3">
            <label class="grid gap-1 text-sm">
              <span class="text-slate-600">Приоритет</span>
              <select v-model="form.priority" class="cursor-pointer rounded-lg border border-slate-200 px-2 py-2 text-sm">
                <option v-for="(label, key) in PRIORITY_LABELS" :key="key" :value="key">{{ label }}</option>
              </select>
            </label>
            <label class="grid gap-1 text-sm">
              <span class="text-slate-600">Заказчик</span>
              <select v-model.number="form.customerId" class="cursor-pointer rounded-lg border border-slate-200 px-2 py-2 text-sm">
                <option v-for="c in customers" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </label>
            <label class="grid gap-1 text-sm">
              <span class="text-slate-600">Категория</span>
              <select v-model.number="form.categoryId" class="cursor-pointer rounded-lg border border-slate-200 px-2 py-2 text-sm">
                <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </label>
          </div>

          <p v-if="formError" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ formError }}</p>

          <div class="flex justify-end gap-2">
            <button type="button" class="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50" @click="creating = false">
              Отмена
            </button>
            <button type="submit" :disabled="createPending" class="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50">
              {{ createPending ? 'Создаём…' : 'Создать' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
