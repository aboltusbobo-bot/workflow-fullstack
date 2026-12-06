// Zod-схемы входных данных — единственный источник валидации для API.
// Используются сервером в каждом endpoint'е.

import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Некорректный email'),
  password: z.string().min(1, 'Введите пароль'),
})

export const createRequestSchema = z.object({
  title: z.string().trim().min(3, 'Название — минимум 3 символа').max(200),
  description: z.string().trim().min(10, 'Описание — минимум 10 символов').max(5000),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  customerId: z.number().int().positive(),
  categoryId: z.number().int().positive(),
})

export const updateRequestSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    status: z.enum(['new', 'in_progress', 'review', 'done', 'cancelled', 'escalated']).optional(),
    // обязательна при переводе в escalated — проверяется refine ниже
    escalationReason: z.string().trim().min(5, 'Причина эскалации — минимум 5 символов').max(1000).optional(),
    assigneeId: z.number().int().positive().nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Нет полей для обновления' })
  .refine((data) => data.status !== 'escalated' || !!data.escalationReason, {
    message: 'Для эскалации обязательно укажите причину',
    path: ['escalationReason'],
  })

export const updateSlaSchema = z.object({
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  hours: z.number().int().min(1, 'Минимум 1 час').max(720, 'Максимум 720 часов'),
})

export const createCommentSchema = z.object({
  text: z.string().trim().min(1, 'Комментарий не может быть пустым').max(2000),
})

export const updateUserSchema = z
  .object({
    active: z.boolean().optional(),
    role: z.enum(['client', 'operator', 'agent', 'admin']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Нет полей для обновления' })

export type LoginInput = z.infer<typeof loginSchema>
export type CreateRequestInput = z.infer<typeof createRequestSchema>
export type UpdateRequestInput = z.infer<typeof updateRequestSchema>
export type CreateCommentInput = z.infer<typeof createCommentSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type UpdateSlaInput = z.infer<typeof updateSlaSchema>
