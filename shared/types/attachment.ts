// Типы домена вложений

export interface AttachmentItem {
  id: number
  requestId: number
  uploaderId: number
  uploaderName?: string
  filename: string
  mime: string
  /** Размер в байтах */
  size: number
  createdAt: string
}
