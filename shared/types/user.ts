// Типы домена пользователей — используются и в app/, и в server/ (импорт только из shared/)

export type Role = 'client' | 'operator' | 'agent' | 'admin'

export interface SessionUser {
  id: number
  email: string
  name: string
  role: Role
  active: boolean
}

export interface UserListItem {
  id: number
  email: string
  name: string
  role: Role
  active: boolean
  createdAt: string
}
