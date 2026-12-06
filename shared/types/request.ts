// Типы домена заявок и комментариев — используются и в app/, и в server/

export type RequestStatus = 'new' | 'in_progress' | 'review' | 'done' | 'cancelled'

export type RequestPriority = 'low' | 'medium' | 'high' | 'critical'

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
