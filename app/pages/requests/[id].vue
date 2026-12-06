<script setup lang="ts">
import type { CommentItem, RequestItem } from '#shared/types'
import { PRIORITY_LABELS, STATUS_LABELS } from '#shared/utils/transitions'
import { formatDateUtc } from '#shared/utils/format'

const route = useRoute()
const id = Number(route.params.id)

// Страница владеет только загрузкой данных; действия — в доменных composables
const { data, refresh, error: fetchError } = await useFetch<{ request: RequestItem }>(`/api/requests/${id}`)

// заявки нет или нет доступа → настоящий HTTP 404 со страницей ошибки
if (fetchError.value?.statusCode === 404) {
  throw createError({ statusCode: 404, statusMessage: 'Заявка не найдена', fatal: true })
}

const request = computed(() => data.value?.request ?? null)

const commentsData = await useFetch<{ comments: CommentItem[] }>(`/api/requests/${id}/comments`)

const {
  nextStatuses, changeStatus, changePriority, canAssign, staff, changeAssignee, notify,
  onStatusClick, escalateOpen, escalateReason, submitEscalate, sla,
} = useRequestDetails({ id, request, refresh })
const { error, info } = notify

// вложения — грузим на клиенте
const attachmentsApi = useAttachments({ id, notify })
onMounted(attachmentsApi.load)

const { comments, commentText, sending, submitComment } = useComments({ id, commentsData, notify })
</script>

<template>
  <section>
    <NuxtLink to="/app" class="inline-flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-500">
      ← Назад к списку
    </NuxtLink>

    <div v-if="!request" class="mt-16 text-center text-slate-500">Заявка не найдена или у вас нет к ней доступа</div>

    <div v-else class="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-sm font-semibold text-slate-400">{{ request.code }}</span>
          <span class="rounded-full px-2.5 py-0.5 text-xs font-medium" :class="STATUS_BADGE_CLASSES[request.status]">
            {{ STATUS_LABELS[request.status] }}
          </span>
          <span
            v-if="sla"
            class="rounded-full px-2.5 py-0.5 text-xs font-medium"
            :class="{
              'bg-red-100 text-red-800': sla.state === 'breached',
              'bg-amber-100 text-amber-800': sla.state === 'approaching',
              'bg-slate-100 text-slate-600': sla.state === 'ok',
            }"
          >
            {{ sla.label }}<template v-if="request.slaDueAt"> · до {{ formatDateUtc(request.slaDueAt) }}</template>
          </span>
        </div>
        <h1 class="mt-2 text-xl font-bold">{{ request.title }}</h1>
        <p class="mt-2 text-slate-600">{{ request.description }}</p>
        <p v-if="request.status === 'escalated' && request.escalationReason" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          <span class="font-medium">Причина эскалации:</span> {{ request.escalationReason }}
        </p>
        <div class="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-400">
          <span>Автор: {{ request.authorName }}</span>
          <span>Заказчик: {{ request.customerName }} · {{ request.categoryName }}</span>
          <span>Создана: {{ formatDateUtc(request.createdAt) }}</span>
          <span>Обновлена: {{ formatDateUtc(request.updatedAt) }}</span>
        </div>

        <div class="mt-6 border-t border-slate-100 pt-4">
          <h2 class="text-sm font-semibold">Комментарии ({{ comments.length }})</h2>
          <ul v-if="comments.length" class="mt-3 flex flex-col gap-3">
            <li v-for="comment in comments" :key="comment.id">
              <p class="text-sm">
                <span class="font-medium">{{ comment.authorName }}</span>
                <span class="ml-2 text-xs text-slate-400">{{ formatDateUtc(comment.createdAt) }}</span>
              </p>
              <p class="mt-0.5 text-sm text-slate-600">{{ comment.text }}</p>
            </li>
          </ul>
          <p v-else class="mt-3 text-sm text-slate-400">Комментариев пока нет.</p>

          <form class="mt-4 flex flex-col gap-2" @submit.prevent="submitComment">
            <textarea
              v-model="commentText"
              aria-label="Текст комментария"
              rows="3"
              placeholder="Написать комментарий…"
              class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              :disabled="!commentText.trim() || sending"
              class="cursor-pointer self-end rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {{ sending ? 'Отправляем…' : 'Отправить' }}
            </button>
          </form>
        </div>

        <div class="mt-6 border-t border-slate-100 pt-4">
          <h2 class="text-sm font-semibold">Вложения ({{ attachmentsApi.attachments.value.length }})</h2>
          <ul v-if="attachmentsApi.attachments.value.length" class="mt-3 flex flex-col gap-2">
            <li v-for="a in attachmentsApi.attachments.value" :key="a.id" class="flex items-center justify-between text-sm">
              <a :href="`/api/attachments/${a.id}`" class="text-indigo-600 hover:text-indigo-500">
                {{ a.filename }}
              </a>
              <span class="text-xs text-slate-400">{{ a.uploaderName }} · {{ formatDateUtc(a.createdAt) }}</span>
            </li>
          </ul>
          <p v-else class="mt-3 text-sm text-slate-400">Вложений пока нет.</p>
          <label class="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50">
            <input type="file" class="hidden" aria-label="Прикрепить файл" :accept="attachmentsApi.accept" @change="attachmentsApi.onFileInput" />
            {{ attachmentsApi.uploading.value ? 'Загружаем…' : 'Прикрепить файл' }}
          </label>
          <p class="mt-1 text-xs text-slate-400">До 5 МБ, не больше 10 файлов: {{ attachmentsApi.allowedLabel }}</p>
        </div>
      </div>

      <aside class="h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 class="text-sm font-semibold">Управление</h2>

        <p v-if="error" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
        <p v-if="info" class="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{{ info }}</p>

        <div class="mt-4">
          <p class="text-sm text-slate-500">Перевести в статус</p>
          <div v-if="nextStatuses.length" class="mt-2 flex flex-col gap-2">
            <button
              v-for="s in nextStatuses"
              :key="s"
              type="button"
              class="cursor-pointer rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
              @click="onStatusClick(s)"
            >
              {{ STATUS_LABELS[s] }}
            </button>
          </div>
          <p v-else class="mt-2 text-xs text-slate-400">
            Переходы из текущего статуса для вашей роли недоступны
          </p>
        </div>

        <label class="mt-4 grid gap-1 text-sm">
          <span class="text-slate-500">Приоритет</span>
          <select
            :value="request.priority"
            class="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm"
            @change="changePriority"
          >
            <option v-for="(label, key) in PRIORITY_LABELS" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>

        <label v-if="canAssign" class="mt-4 grid gap-1 text-sm">
          <span class="text-slate-500">Исполнитель</span>
          <select
            :value="request.assigneeId ?? ''"
            class="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm"
            @change="changeAssignee"
          >
            <option value="">Не назначен</option>
            <option
              v-for="u in staff.filter((s) => s.role !== 'client')"
              :key="u.id"
              :value="u.id"
              :disabled="!u.active"
            >
              {{ u.name }}{{ u.active ? '' : ' (деактивирован)' }}
            </option>
          </select>
        </label>
        <p v-else class="mt-4 text-xs text-slate-400">
          Исполнитель: {{ request.assigneeName ?? 'не назначен' }}
        </p>
      </aside>
    </div>

    <!-- Эскалация: обязательная причина -->
    <div v-if="escalateOpen" class="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-label="Эскалация заявки" @click.self="escalateOpen = false" @keydown.esc="escalateOpen = false">
      <div class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <h2 class="text-lg font-bold">Эскалировать заявку</h2>
        <p class="mt-1 text-sm text-slate-500">Укажите причину эскалации — без неё перевести заявку нельзя</p>
        <form class="mt-4 grid gap-3" @submit.prevent="submitEscalate">
          <textarea
            v-model="escalateReason"
            aria-label="Причина эскалации"
            required
            minlength="5"
            rows="3"
            placeholder="Например: массовая проблема, нужен старший инженер…"
            class="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <div class="flex justify-end gap-2">
            <button type="button" class="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50" @click="escalateOpen = false">
              Отмена
            </button>
            <button type="submit" class="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500">
              Эскалировать
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
