// Общие типы WorkFlow — используются и в app/, и в server/ (импорт только из shared/)

export type Role = 'client' | 'operator' | 'agent' | 'admin'

export type RequestStatus = 'new' | 'in_progress' | 'review' | 'done' | 'cancelled'

export type RequestPriority = 'low' | 'medium' | 'high' | 'critical'

export interface SessionUser {
  id: number
  email: string
  name: string
  role: Role
  active: boolean
}

export interface Customer {
  id: number
  name: string
  company: string
}

export interface Category {
  id: number
  name: string
}

export interface RequestItem {
  id: number
  code: string
  title: string
  description: string
  status: RequestStatus
  priority: RequestPriority
  authorId: number
  authorName?: string
  assigneeId: number | null
  assigneeName?: string | null
  customerId: number
  customerName?: string
  categoryId: number
  categoryName?: string
  createdAt: string
  updatedAt: string
}

export interface CommentItem {
  id: number
  requestId: number
  authorId: number
  authorName?: string
  text: string
  createdAt: string
}

export interface UserListItem {
  id: number
  email: string
  name: string
  role: Role
  active: boolean
  createdAt: string
}
