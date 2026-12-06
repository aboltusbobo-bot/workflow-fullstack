<script setup lang="ts">
import type { NotificationItem } from '#shared/types'
import { formatDateUtc } from '#shared/utils/format'

const notifications = useNotifications()

onMounted(async () => {
  await notifications.refresh()
})

async function open(n: NotificationItem) {
  if (!n.readAt) {
    await $fetch('/api/notifications/read', { method: 'POST', body: { ids: [n.id] } })
    await notifications.refresh()
  }
  if (n.requestId) await navigateTo(`/requests/${n.requestId}`)
}

const TYPE_LABELS: Record<NotificationItem['type'], string> = {
  assigned: 'Назначение',
  escalated: 'Эскалация',
  sla_approaching: 'SLA',
}
</script>

<template>
  <section>
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold">Уведомления</h1>
      <button
        v-if="notifications.unread.value"
        type="button"
        class="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
        @click="notifications.markAllRead()"
      >
        Прочитать все ({{ notifications.unread.value }})
      </button>
    </div>

    <div v-if="!notifications.items.value.length" class="mt-16 text-center text-slate-500">
      Уведомлений пока нет
    </div>

    <ul v-else class="mt-4 flex flex-col gap-2">
      <li
        v-for="n in notifications.items.value"
        :key="n.id"
        class="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
        :class="{ 'opacity-60': n.readAt }"
        @click="open(n)"
      >
        <div class="flex items-center gap-2">
          <span
            class="rounded-full px-2 py-0.5 text-xs font-medium"
            :class="{
              'bg-indigo-100 text-indigo-700': n.type === 'assigned',
              'bg-red-100 text-red-800': n.type === 'escalated',
              'bg-amber-100 text-amber-800': n.type === 'sla_approaching',
            }"
          >
            {{ TYPE_LABELS[n.type] }}
          </span>
          <span v-if="!n.readAt" class="h-2 w-2 rounded-full bg-red-600" aria-label="Непрочитанное" />
          <span class="ml-auto text-xs text-slate-400">{{ formatDateUtc(n.createdAt) }}</span>
        </div>
        <p class="mt-1 text-sm">{{ n.text }}</p>
      </li>
    </ul>
  </section>
</template>
