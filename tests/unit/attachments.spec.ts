// Unit-тесты правил вложений (shared/utils/attachments.ts)

import { describe, expect, it } from 'vitest'
import {
  ATTACHMENT_MAX_PER_REQUEST,
  ATTACHMENT_MAX_SIZE,
  formatFileSize,
  validateAttachment,
} from '../../shared/utils/attachments'

describe('validateAttachment', () => {
  const png = { size: 1024, mime: 'image/png' }

  it('допустимый файл проходит', () => {
    expect(validateAttachment(png, 0)).toBeNull()
  })

  it('отклоняет превышение лимита количества', () => {
    expect(validateAttachment(png, ATTACHMENT_MAX_PER_REQUEST)).toMatch(/Не больше 10/)
    expect(validateAttachment(png, ATTACHMENT_MAX_PER_REQUEST - 1)).toBeNull()
  })

  it('отклоняет файл больше лимита размера', () => {
    expect(validateAttachment({ size: ATTACHMENT_MAX_SIZE + 1, mime: 'image/png' }, 0)).toMatch(/МБ/)
    expect(validateAttachment({ size: ATTACHMENT_MAX_SIZE, mime: 'image/png' }, 0)).toBeNull()
  })

  it('отклоняет пустой файл', () => {
    expect(validateAttachment({ size: 0, mime: 'image/png' }, 0)).toMatch(/пустой/)
  })

  it('отклоняет недопустимый тип', () => {
    expect(validateAttachment({ size: 1024, mime: 'application/x-msdownload' }, 0)).toMatch(/не поддерживается/)
  })

  it('принимает все разрешённые типы', () => {
    for (const mime of ['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain']) {
      expect(validateAttachment({ size: 100, mime }, 0), mime).toBeNull()
    }
  })
})

describe('formatFileSize', () => {
  it('форматирует байты, килобайты и мегабайты', () => {
    expect(formatFileSize(500)).toBe('500 Б')
    expect(formatFileSize(2048)).toBe('2.0 КБ')
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 МБ')
  })
})
