// Домен attachments: загрузка и список вложений заявки.
// Лимиты проверяются на клиенте (быстрый отклик) по тем же shared-правилам,
// что и на сервере (обязательная проверка).

import type { AttachmentItem } from '#shared/types'
import { ATTACHMENT_ALLOWED_MIME, ATTACHMENT_ALLOWED_LABEL, validateAttachment } from '#shared/utils/attachments'

interface AttachmentsSource {
  id: number
  notify: ReturnType<typeof useNotify>
}

export function useAttachments({ id, notify }: AttachmentsSource) {
  const attachments = ref<AttachmentItem[]>([])
  const uploading = ref(false)

  async function load() {
    const res = await $fetch<{ attachments: AttachmentItem[] }>(`/api/requests/${id}/attachments`)
    attachments.value = res.attachments
  }

  async function upload(file: File) {
    // быстрая проверка на клиенте; сервер всё равно перепроверяет
    const error = validateAttachment({ size: file.size, mime: file.type }, attachments.value.length)
    if (error) {
      notify.showError({ data: { statusMessage: error } })
      return false
    }
    uploading.value = true
    try {
      const form = new FormData()
      form.append('file', file)
      await $fetch(`/api/requests/${id}/attachments`, { method: 'POST', body: form })
      notify.showInfo(`Файл «${file.name}» загружен`)
      await load()
      return true
    } catch (err) {
      await notify.showError(err)
      return false
    } finally {
      uploading.value = false
    }
  }

  async function onFileInput(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (file) await upload(file)
    input.value = '' // тот же файл можно выбрать повторно
  }

  return {
    attachments,
    uploading,
    load,
    upload,
    onFileInput,
    accept: ATTACHMENT_ALLOWED_MIME.join(','),
    allowedLabel: ATTACHMENT_ALLOWED_LABEL,
  }
}
