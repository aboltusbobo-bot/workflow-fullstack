// Домен requests: оркестрация карточки заявки — смена статуса, приоритета,
// исполнителя. Страница владеет только загрузкой данных (useFetch) и разметкой.

import type { RequestItem, RequestStatus } from '#shared/types'
import { allowedTransitions, STATUS_LABELS } from '#shared/utils/transitions'
import { SLA_APPROACH_THRESHOLD } from '#shared/utils/sla'

interface RequestDetailsSource {
  id: number
  request: Ref<RequestItem | null>
  refresh: () => Promise<void>
}

export function useRequestDetails({ id, request, refresh }: RequestDetailsSource) {
  const { user, isOperator } = useAuth()
  const notify = useNotify()
  const users = useUsers()

  // --- переходы статусов: кнопки строятся из shared-правил, сервер их же проверяет ---
  const nextStatuses = computed<RequestStatus[]>(() => {
    const r = request.value
    if (!r || !user.value) return []
    return allowedTransitions(r.status, {
      role: user.value.role,
      userId: user.value.id,
      assigneeId: r.assigneeId,
      authorId: r.authorId,
    })
  })

  async function patch(body: Record<string, unknown>) {
    try {
      await $fetch(`/api/requests/${id}`, { method: 'PATCH', body })
      await refresh()
      return true
    } catch (err) {
      await notify.showError(err)
      await refresh()
      return false
    }
  }

  async function changeStatus(status: RequestStatus) {
    if (await patch({ status })) {
      notify.showInfo(`Статус изменён на «${STATUS_LABELS[status]}»`)
    }
  }

  // --- эскалация: требует обязательную причину (модалка на странице) ---
  const escalateOpen = ref(false)
  const escalateReason = ref('')

  // Esc закрывает модалку независимо от того, где фокус; при открытии фокус в поле причины
  function onEscalateKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') escalateOpen.value = false
  }
  if (import.meta.client) {
    watch(escalateOpen, async (open) => {
      if (open) {
        window.addEventListener('keydown', onEscalateKeydown)
        await nextTick()
        document.querySelector<HTMLElement>('[aria-label="Причина эскалации"]')?.focus()
      } else {
        window.removeEventListener('keydown', onEscalateKeydown)
      }
    })
  }

  function onStatusClick(status: RequestStatus) {
    if (status === 'escalated') {
      escalateReason.value = ''
      escalateOpen.value = true
    } else {
      changeStatus(status)
    }
  }

  async function submitEscalate() {
    if (await patch({ status: 'escalated', escalationReason: escalateReason.value.trim() })) {
      escalateOpen.value = false
      notify.showInfo('Заявка эскалирована')
    }
  }

  // --- SLA: состояние дедлайна для бейджа ---
  const sla = computed<{ state: 'ok' | 'approaching' | 'breached'; label: string } | null>(() => {
    const r = request.value
    if (!r?.slaDueAt || r.status === 'done' || r.status === 'cancelled') return null
    const created = new Date(r.createdAt).getTime()
    const due = new Date(r.slaDueAt).getTime()
    const t = Date.now()
    if (t >= due) return { state: 'breached', label: 'SLA просрочен' }
    if (t - created >= (due - created) * SLA_APPROACH_THRESHOLD) {
      return { state: 'approaching', label: 'SLA на исходе' }
    }
    return { state: 'ok', label: 'SLA в норме' }
  })

  async function changePriority(event: Event) {
    await patch({ priority: (event.target as HTMLSelectElement).value })
  }

  // --- исполнитель (operator/admin) ---
  const canAssign = isOperator

  // список сотрудников грузим только на клиенте — иначе при SSR нет cookie сессии
  onMounted(() => {
    if (canAssign.value) users.loadStaff()
  })

  async function changeAssignee(event: Event) {
    const raw = (event.target as HTMLSelectElement).value
    await patch({ assigneeId: raw ? Number(raw) : null })
  }

  return {
    nextStatuses,
    changeStatus,
    onStatusClick,
    escalateOpen,
    escalateReason,
    submitEscalate,
    sla,
    changePriority,
    canAssign,
    staff: users.staff,
    changeAssignee,
    notify,
  }
}
