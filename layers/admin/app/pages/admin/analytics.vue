<script setup lang="ts">
import type { AdminAnalytics } from '#shared/types'
import { STATUS_LABELS } from '#shared/utils/transitions'

const { isAdmin } = useAuth()

const { data } = await useFetch<{ analytics: AdminAnalytics }>('/api/admin/analytics')
const analytics = computed(() => data.value?.analytics ?? null)

const maxStatus = computed(() => Math.max(1, ...(analytics.value?.byStatus.map((s) => s.count) ?? [1])))
</script>

<template>
  <section>
    <div v-if="!isAdmin" class="mt-16 text-center text-slate-500">
      Страница доступна только администратору
    </div>

    <template v-else-if="analytics">
      <h1 class="text-xl font-bold">Аналитика</h1>
      <p class="mt-0.5 text-sm text-slate-500">Статусы заявок, соблюдение SLA и загрузка исполнителей</p>

      <div class="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <!-- По статусам -->
        <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 class="text-sm font-semibold">Заявки по статусам</h2>
          <ul class="mt-3 flex flex-col gap-2">
            <li v-for="s in analytics.byStatus" :key="s.status" class="text-sm">
              <div class="flex items-center justify-between">
                <span>{{ STATUS_LABELS[s.status] }}</span>
                <span class="font-medium">{{ s.count }}</span>
              </div>
              <div class="mt-1 h-1.5 rounded-full bg-slate-100">
                <div
                  class="h-1.5 rounded-full"
                  :class="s.status === 'escalated' ? 'bg-red-500' : 'bg-indigo-500'"
                  :style="{ width: `${(s.count / maxStatus) * 100}%` }"
                />
              </div>
            </li>
          </ul>
        </div>

        <!-- SLA -->
        <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 class="text-sm font-semibold">SLA по открытым заявкам</h2>
          <div class="mt-4 grid grid-cols-3 gap-3 text-center">
            <div class="rounded-lg bg-emerald-50 p-3">
              <p class="text-2xl font-bold text-emerald-700">{{ analytics.sla.ok }}</p>
              <p class="text-xs text-slate-500">в норме</p>
            </div>
            <div class="rounded-lg bg-amber-50 p-3">
              <p class="text-2xl font-bold text-amber-700">{{ analytics.sla.approaching }}</p>
              <p class="text-xs text-slate-500">на исходе</p>
            </div>
            <div class="rounded-lg bg-red-50 p-3">
              <p class="text-2xl font-bold text-red-700">{{ analytics.sla.breached }}</p>
              <p class="text-xs text-slate-500">просрочены</p>
            </div>
          </div>
          <p class="mt-3 text-xs text-slate-400">
            Открытых заявок: {{ analytics.sla.open }} · «на исходе» — прошло ≥80% времени до дедлайна
          </p>
        </div>

        <!-- Загрузка -->
        <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 class="text-sm font-semibold">Загрузка исполнителей</h2>
          <p v-if="!analytics.workload.length" class="mt-3 text-sm text-slate-400">
            Нет открытых назначенных заявок
          </p>
          <table v-else class="mt-3 w-full text-sm">
            <thead>
              <tr class="border-b border-slate-100 text-left text-xs text-slate-400">
                <th class="py-2 font-medium">Исполнитель</th>
                <th class="py-2 text-right font-medium">Открытые</th>
                <th class="py-2 text-right font-medium">Просрочено</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="w in analytics.workload" :key="w.userId" class="border-b border-slate-50 last:border-0">
                <td class="py-2">{{ w.name }}</td>
                <td class="py-2 text-right font-medium">{{ w.open }}</td>
                <td class="py-2 text-right font-medium" :class="w.breached ? 'text-red-600' : 'text-slate-400'">
                  {{ w.breached }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </section>
</template>
