// Обёртка для async-операций: игнорирует повторный вызов, пока предыдущий не завершён.
// Защита от двойной отправки (двойной клик, Enter+клик и т.п.).

import { ref } from 'vue'

export function useSingleFlight<T extends unknown[], R>(fn: (...args: T) => Promise<R>) {
  const pending = ref(false)

  async function run(...args: T): Promise<R | undefined> {
    if (pending.value) return undefined
    pending.value = true
    try {
      return await fn(...args)
    } finally {
      pending.value = false
    }
  }

  return { pending, run }
}
