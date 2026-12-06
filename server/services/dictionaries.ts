// Сервис справочников (домен customers): заказчики и категории заявок.

import { pool } from '../db/pool'
import type { Category, Customer } from '#shared/types'

export async function listCustomers(): Promise<Customer[]> {
  const { rows } = await pool.query('SELECT id, name, company FROM customers ORDER BY name')
  return rows
}

export async function listCategories(): Promise<Category[]> {
  const { rows } = await pool.query('SELECT id, name FROM categories ORDER BY name')
  return rows
}
