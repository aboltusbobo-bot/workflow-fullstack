// Домен customers: справочники заказчиков и категорий.
// Грузятся лениво (перед открытием формы создания) и кешируются в памяти.

import type { Category, Customer } from '#shared/types'

export function useDictionaries() {
  const customers = ref<Customer[]>([])
  const categories = ref<Category[]>([])
  const loaded = ref(false)

  async function load() {
    if (loaded.value) return
    const [c, k] = await Promise.all([
      $fetch<{ customers: Customer[] }>('/api/customers'),
      $fetch<{ categories: Category[] }>('/api/categories'),
    ])
    customers.value = c.customers
    categories.value = k.categories
    loaded.value = true
  }

  return { customers, categories, loaded, load }
}
