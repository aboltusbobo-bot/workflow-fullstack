// Unit-тесты SLA-правил (shared/utils/sla.ts)

import { describe, expect, it } from 'vitest'
import { computeSlaDueAt, SLA_APPROACH_THRESHOLD, slaState } from '../../shared/utils/sla'

const created = new Date('2026-01-01T12:00:00Z')
const at = (hours: number) => new Date(created.getTime() + hours * 3600 * 1000)

describe('computeSlaDueAt', () => {
  it('дедлайн = создание + часы SLA', () => {
    expect(computeSlaDueAt(created, 8).toISOString()).toBe('2026-01-01T20:00:00.000Z')
  })
})

describe('slaState', () => {
  const base = { status: 'in_progress', createdAt: created, slaHours: 10 }

  it('в норме в начале срока', () => {
    expect(slaState({ ...base, now: at(2) })).toBe('ok')
  })

  it('approaching после 80% времени', () => {
    expect(slaState({ ...base, now: at(10 * SLA_APPROACH_THRESHOLD) })).toBe('approaching')
    expect(slaState({ ...base, now: at(9.9) })).toBe('approaching')
  })

  it('breached после дедлайна', () => {
    expect(slaState({ ...base, now: at(10) })).toBe('breached')
    expect(slaState({ ...base, now: at(50) })).toBe('breached')
  })

  it('по закрытым заявкам SLA не тикает', () => {
    expect(slaState({ ...base, status: 'done', now: at(50) })).toBe('ok')
    expect(slaState({ ...base, status: 'cancelled', now: at(50) })).toBe('ok')
  })

  it('без настройки SLA состояние всегда ok', () => {
    expect(slaState({ ...base, slaHours: null, now: at(50) })).toBe('ok')
  })
})
