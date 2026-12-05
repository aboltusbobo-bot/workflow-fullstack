// Unit-тест composable useLatestQuery — защита от гонки запросов.
// Регрессия бага «устаревший ответ поиска перезаписывал более новый результат».
import { describe, expect, it } from 'vitest'
import { useLatestQuery } from '../../app/composables/useLatestQuery'

describe('useLatestQuery', () => {
  it('возвращает результат единственного запроса', async () => {
    const q = useLatestQuery(async (x: string) => `result:${x}`)
    expect(await q.run('a')).toBe('result:a')
  })

  it('медленный устаревший ответ отбрасывается (null), побеждает последний запрос', async () => {
    // Имитируем сеть: первый запрос отвечает дольше второго
    const delays: Record<string, number> = { slow: 60, fast: 10 }
    const q = useLatestQuery(async (key: string) => {
      await new Promise((r) => setTimeout(r, delays[key]))
      return `response:${key}`
    })

    const stalePromise = q.run('slow') // ушёл первым, но ответит позже
    const freshPromise = q.run('fast') // ушёл вторым, ответит раньше

    expect(await freshPromise).toBe('response:fast')
    expect(await stalePromise).toBeNull() // устаревший ответ выброшен
  })

  it('середина цепочки запросов тоже отбрасывается', async () => {
    const q = useLatestQuery(async (n: number) => {
      await new Promise((r) => setTimeout(r, (3 - n) * 10)) // чем меньше n, тем дольше
      return n
    })
    const results = await Promise.all([q.run(1), q.run(2), q.run(3)])
    expect(results).toEqual([null, null, 3]) // жив только последний
  })
})
