// Unit-тесты Zod-схем входных данных (shared/validation.ts)
import { describe, expect, it } from 'vitest'
import {
  createCommentSchema,
  createRequestSchema,
  loginSchema,
  updateRequestSchema,
  updateSlaSchema,
  updateUserSchema,
} from '../../shared/utils/validation'

describe('loginSchema', () => {
  it('принимает валидный email и пароль, нормализует email', () => {
    const r = loginSchema.parse({ email: '  Client@WF.Local ', password: 'client123' })
    expect(r.email).toBe('client@wf.local')
  })

  it('отклоняет некорректный email', () => {
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(false)
  })

  it('отклоняет пустой пароль', () => {
    expect(loginSchema.safeParse({ email: 'a@b.c', password: '' }).success).toBe(false)
  })
})

describe('createRequestSchema', () => {
  const valid = {
    title: 'Не работает принтер',
    description: 'Принтер в кабинете 305 не печатает',
    priority: 'high' as const,
    customerId: 1,
    categoryId: 2,
  }

  it('принимает валидную заявку', () => {
    expect(createRequestSchema.safeParse(valid).success).toBe(true)
  })

  it('отклоняет название короче 3 символов', () => {
    expect(createRequestSchema.safeParse({ ...valid, title: 'ab' }).success).toBe(false)
  })

  it('отклоняет описание короче 10 символов', () => {
    expect(createRequestSchema.safeParse({ ...valid, description: 'коротко' }).success).toBe(false)
  })

  it('отклоняет неизвестный приоритет', () => {
    expect(createRequestSchema.safeParse({ ...valid, priority: 'urgent' }).success).toBe(false)
  })

  it('отклоняет нецелый customerId', () => {
    expect(createRequestSchema.safeParse({ ...valid, customerId: 1.5 }).success).toBe(false)
  })
})

describe('updateRequestSchema', () => {
  it('принимает частичное обновление', () => {
    expect(updateRequestSchema.safeParse({ status: 'review' }).success).toBe(true)
  })

  it('принимает снятие исполнителя (assigneeId: null)', () => {
    expect(updateRequestSchema.safeParse({ assigneeId: null }).success).toBe(true)
  })

  it('отклоняет пустой объект — нечего обновлять', () => {
    expect(updateRequestSchema.safeParse({}).success).toBe(false)
  })

  it('отклоняет неизвестный статус', () => {
    expect(updateRequestSchema.safeParse({ status: 'archived' }).success).toBe(false)
  })
})

describe('createCommentSchema', () => {
  it('отклоняет пустой комментарий', () => {
    expect(createCommentSchema.safeParse({ text: '   ' }).success).toBe(false)
  })

  it('принимает нормальный текст', () => {
    expect(createCommentSchema.safeParse({ text: 'Принято в работу' }).success).toBe(true)
  })
})

describe('updateUserSchema', () => {
  it('принимает деактивацию', () => {
    expect(updateUserSchema.safeParse({ active: false }).success).toBe(true)
  })

  it('отклоняет пустой объект', () => {
    expect(updateUserSchema.safeParse({}).success).toBe(false)
  })
})

describe('updateRequestSchema — эскалация', () => {
  it('требует причину при переводе в escalated', () => {
    const r = updateRequestSchema.safeParse({ status: 'escalated' })
    expect(r.success).toBe(false)
  })

  it('принимает эскалацию с причиной', () => {
    const r = updateRequestSchema.safeParse({ status: 'escalated', escalationReason: 'Массовый инцидент' })
    expect(r.success).toBe(true)
  })

  it('отклоняет слишком короткую причину', () => {
    const r = updateRequestSchema.safeParse({ status: 'escalated', escalationReason: 'abc' })
    expect(r.success).toBe(false)
  })

  it('обычный перевод статуса без причины — ок', () => {
    expect(updateRequestSchema.safeParse({ status: 'in_progress' }).success).toBe(true)
  })
})

describe('updateSlaSchema', () => {
  it('принимает корректные часы', () => {
    expect(updateSlaSchema.safeParse({ priority: 'high', hours: 8 }).success).toBe(true)
  })

  it('отклоняет ноль и отрицательные значения', () => {
    expect(updateSlaSchema.safeParse({ priority: 'high', hours: 0 }).success).toBe(false)
    expect(updateSlaSchema.safeParse({ priority: 'high', hours: -5 }).success).toBe(false)
  })

  it('отклоняет неизвестный приоритет', () => {
    expect(updateSlaSchema.safeParse({ priority: 'urgent', hours: 8 }).success).toBe(false)
  })
})
