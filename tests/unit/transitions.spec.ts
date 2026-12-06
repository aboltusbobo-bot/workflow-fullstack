// Unit-тесты бизнес-правил переходов статусов (shared/transitions.ts)
import { describe, expect, it } from 'vitest'
import { allowedTransitions, canTransition, TRANSITIONS } from '../../shared/utils/transitions'
import type { RequestStatus } from '../../shared/types/index'

const ctx = {
  client: { role: 'client' as const, userId: 10, assigneeId: null, authorId: 10 },
  otherClient: { role: 'client' as const, userId: 11, assigneeId: null, authorId: 10 },
  operator: { role: 'operator' as const, userId: 20, assigneeId: null, authorId: 10 },
  agent: { role: 'agent' as const, userId: 30, assigneeId: 30, authorId: 10 },
  otherAgent: { role: 'agent' as const, userId: 31, assigneeId: 30, authorId: 10 },
}

describe('canTransition — матрица переходов', () => {
  it('operator может взять новую заявку в работу', () => {
    expect(canTransition('new', 'in_progress', ctx.operator)).toBe(true)
  })

  it('client НЕ может взять заявку в работу', () => {
    expect(canTransition('new', 'in_progress', ctx.client)).toBe(false)
  })

  it('client-автор может отменить свою новую заявку', () => {
    expect(canTransition('new', 'cancelled', ctx.client)).toBe(true)
  })

  it('чужой client НЕ может отменить заявку (onlyAuthor)', () => {
    expect(canTransition('new', 'cancelled', ctx.otherClient)).toBe(false)
  })

  it('agent-исполнитель может отправить на проверку', () => {
    expect(canTransition('in_progress', 'review', ctx.agent)).toBe(true)
  })

  it('agent, не назначенный исполнителем, НЕ может отправить на проверку (onlyAssignee)', () => {
    expect(canTransition('in_progress', 'review', ctx.otherAgent)).toBe(false)
  })

  it('operator может отправить на проверку без назначения (обход onlyAssignee)', () => {
    expect(canTransition('in_progress', 'review', ctx.operator)).toBe(true)
  })

  it('нельзя перевести напрямую new → done (нет такого правила)', () => {
    expect(canTransition('new', 'done', ctx.operator)).toBe(false)
  })

  it('из терминальных статусов нет переходов', () => {
    const terminal: RequestStatus[] = ['done', 'cancelled']
    for (const from of terminal) {
      expect(TRANSITIONS[from]).toEqual([])
      expect(canTransition(from, 'new', ctx.operator)).toBe(false)
    }
  })
})

describe('allowedTransitions — список для UI', () => {
  it('operator из new видит in_progress, cancelled и escalated', () => {
    expect(allowedTransitions('new', ctx.operator)).toEqual(['in_progress', 'cancelled', 'escalated'])
  })

  it('client-автор из new видит только cancelled', () => {
    expect(allowedTransitions('new', ctx.client)).toEqual(['cancelled'])
  })

  it('agent-исполнитель из in_progress видит review и escalated', () => {
    expect(allowedTransitions('in_progress', ctx.agent)).toEqual(['review', 'escalated'])
  })

  it('operator из review видит done, in_progress, cancelled и escalated', () => {
    expect(allowedTransitions('review', ctx.operator)).toEqual(['done', 'in_progress', 'cancelled', 'escalated'])
  })
})

describe('эскалация (статус escalated)', () => {
  it('client НЕ может эскалировать заявку', () => {
    expect(canTransition('new', 'escalated', ctx.client)).toBe(false)
    expect(canTransition('in_progress', 'escalated', ctx.client)).toBe(false)
  })

  it('agent может эскалировать только свою заявку (onlyAssignee)', () => {
    expect(canTransition('in_progress', 'escalated', ctx.agent)).toBe(true)
    expect(canTransition('in_progress', 'escalated', ctx.otherAgent)).toBe(false)
  })

  it('agent НЕ может эскалировать новую (неназначенную) заявку', () => {
    expect(canTransition('new', 'escalated', ctx.agent)).toBe(false)
  })

  it('operator/admin эскалируют из любого активного статуса', () => {
    expect(canTransition('new', 'escalated', ctx.operator)).toBe(true)
    expect(canTransition('in_progress', 'escalated', ctx.operator)).toBe(true)
    expect(canTransition('review', 'escalated', ctx.operator)).toBe(true)
  })

  it('из escalated можно вернуть в работу или отменить (только operator/admin)', () => {
    expect(allowedTransitions('escalated', ctx.operator)).toEqual(['in_progress', 'cancelled'])
    expect(allowedTransitions('escalated', ctx.agent)).toEqual([])
    expect(allowedTransitions('escalated', ctx.client)).toEqual([])
  })
})
