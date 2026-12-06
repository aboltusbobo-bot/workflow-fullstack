<script setup lang="ts">
import type { SlaSetting } from '#shared/types'
import { PRIORITY_LABELS } from '#shared/utils/transitions'

const { isAdmin } = useAuth()
const notify = useNotify()
const { error, info } = notify

const { data, refresh } = await useFetch<{ settings: SlaSetting[] }>('/api/admin/sla')
const settings = computed(() => data.value?.settings ?? [])

// локальные черновики часов, чтобы не дёргать API на каждое нажатие
const drafts = ref<Record<string, number>>({})
watch(settings, (list) => {
  for (const s of list) drafts.value[s.priority] = s.hours
}, { immediate: true })

const saving = ref<string | null>(null)

async function save(priority: string) {
  saving.value = priority
  try {
    await $fetch('/api/admin/sla', {
      method: 'PATCH',
      body: { priority, hours: Number(drafts.value[priority]) },
    })
    notify.showInfo(`SLA для «${PRIORITY_LABELS[priority as SlaSetting['priority']]}» обновлён`)
    await refresh()
  } catch (err) {
    await notify.showError(err)
  } finally {
    saving.value = null
  }
}
</script>

<template>
  <section>
    <div v-if="!isAdmin" class="mt-16 text-center text-slate-500">
      Страница доступна только администратору
    </div>

    <template v-else>
      <h1 class="text-xl font-bold">Настройка SLA</h1>
      <p class="mt-0.5 text-sm text-slate-500">
        Срок в часах для каждого приоритета. Дедлайн заявки = создание + SLA; при 80% времени исполнитель получает уведомление.
      </p>

      <p v-if="error" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
      <p v-if="info" class="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{{ info }}</p>

      <div class="mt-4 max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-slate-100 text-left text-xs text-slate-400">
              <th class="px-4 py-3 font-medium">Приоритет</th>
              <th class="px-4 py-3 font-medium">Срок, часов</th>
              <th class="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in settings" :key="s.priority" class="border-b border-slate-50 last:border-0">
              <td class="px-4 py-3 font-medium">{{ PRIORITY_LABELS[s.priority] }}</td>
              <td class="px-4 py-3">
                <input
                  v-model.number="drafts[s.priority]"
                  type="number"
                  :aria-label="`Срок SLA в часах для приоритета ${s.priority}`"
                  min="1"
                  max="720"
                  class="w-24 rounded-lg border border-slate-200 px-2 py-1 text-sm"
                />
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  type="button"
                  class="cursor-pointer rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                  :disabled="saving === s.priority || drafts[s.priority] === s.hours"
                  @click="save(s.priority)"
                >
                  {{ saving === s.priority ? 'Сохраняем…' : 'Сохранить' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>
