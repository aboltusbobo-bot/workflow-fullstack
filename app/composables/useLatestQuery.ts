// Защита от гонки асинхронных запросов: «побеждает» только последний вызов.
// Устаревший ответ (пришедший позже, чем ответ на более новый запрос) отбрасывается.

export function useLatestQuery<T extends unknown[], R>(fn: (...args: T) => Promise<R>) {
  let seq = 0

  async function run(...args: T): Promise<R | null> {
    const my = ++seq
    const result = await fn(...args)
    // пока ждали, пользователь успел отправить более новый запрос — этот ответ устарел
    if (my !== seq) return null
    return result
  }

  return { run }
}
