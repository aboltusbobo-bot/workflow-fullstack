// Домен requests: оформление бейджей статусов.
// Раньше этот словарь дублировался в страницах списка и карточки заявки.

import type { RequestStatus } from '#shared/types'

export const STATUS_BADGE_CLASSES: Record<RequestStatus, string> = {
  new: 'bg-sky-100 text-sky-800',
  in_progress: 'bg-amber-100 text-amber-800',
  review: 'bg-violet-100 text-violet-800',
  done: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-slate-200 text-slate-600',
  escalated: 'bg-red-100 text-red-800',
}
