// Типы справочников (заказчики, категории) — используются и в app/, и в server/

export interface Customer {
  id: number
  name: string
  company: string
}

export interface Category {
  id: number
  name: string
}
