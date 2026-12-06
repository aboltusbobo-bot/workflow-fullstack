// Домен requests: оркестрация карточки заявки — смена статуса, приоритета,
// исполнителя. Страница владеет только загрузкой данных (useFetch) и разметкой.

import type { RequestItem, RequestStatus } from '#shared/types'
import { allowedTransitions, STATUS_LABELS } from '#shared/utils/transitions'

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
    changePriority,
    canAssign,
    staff: users.staff,
    changeAssignee,
    notify,
  }
}
