// Правила вложений: лимиты и проверки — единые для клиента и сервера.
// Чистый модуль без Vue/Nitro.

/** Максимальный размер одного файла — 5 МБ */
export const ATTACHMENT_MAX_SIZE = 5 * 1024 * 1024

/** Максимум вложений на одну заявку */
export const ATTACHMENT_MAX_PER_REQUEST = 10

/** Допустимые типы файлов */
export const ATTACHMENT_ALLOWED_MIME: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
]

export const ATTACHMENT_ALLOWED_LABEL = 'PNG, JPEG, WebP, PDF или TXT'

/**
 * Проверить файл по правилам вложений.
 * Возвращает текст ошибки или null, если файл допустим.
 */
export function validateAttachment(file: { size: number; mime: string }, currentCount: number): string | null {
  if (currentCount >= ATTACHMENT_MAX_PER_REQUEST) {
    return `Не больше ${ATTACHMENT_MAX_PER_REQUEST} вложений на заявку`
  }
  if (file.size <= 0) return 'Файл пустой'
  if (file.size > ATTACHMENT_MAX_SIZE) {
    return `Файл больше ${Math.round(ATTACHMENT_MAX_SIZE / 1024 / 1024)} МБ`
  }
  if (!ATTACHMENT_ALLOWED_MIME.includes(file.mime)) {
    return `Тип файла не поддерживается (${ATTACHMENT_ALLOWED_LABEL})`
  }
  return null
}

/** Человекочитаемый размер файла */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`
}
