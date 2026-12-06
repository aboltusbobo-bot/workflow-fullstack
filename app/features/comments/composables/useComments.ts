// Домен comments: добавление комментариев к заявке.
// useSingleFlight не даёт отправить комментарий дважды (двойной клик, Enter во время отправки).

import type { CommentItem } from '#shared/types'

interface CommentsSource {
  id: number
  commentsData: {
    data: Ref<{ comments: CommentItem[] } | null | undefined>
    refresh: () => Promise<void>
  }
  notify: ReturnType<typeof useNotify>
}

export function useComments({ id, commentsData, notify }: CommentsSource) {
  const comments = computed(() => commentsData.data.value?.comments ?? [])
  const commentText = ref('')

  const flight = useSingleFlight(async (text: string) => {
    await $fetch(`/api/requests/${id}/comments`, { method: 'POST', body: { text } })
    commentText.value = ''
    await commentsData.refresh()
  })

  async function submitComment() {
    const text = commentText.value.trim()
    if (!text) return
    try {
      await flight.run(text)
    } catch (err) {
      await notify.showError(err)
    }
  }

  return { comments, commentText, sending: flight.pending, submitComment }
}
