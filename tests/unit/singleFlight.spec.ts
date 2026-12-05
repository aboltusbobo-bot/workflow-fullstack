// Unit-тест composable useSingleFlight — защита от двойной отправки.
// Регрессия бага «двойной клик по кнопке создавал два комментария».
import { describe, expect, it } from 'vitest'
import { useSingleFlight } from '../../app/composables/useSingleFlight'

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

describe('useSingleFlight', () => {
  it('выполняет функцию и возвращает результат', async () => {
    const flight = useSingleFlight(async (x: number) => x * 2)
    expect(await flight.run(21)).toBe(42)
  })

  it('игнорирует повторный вызов, пока первая операция не завершена', async () => {
    let calls = 0
    const flight = useSingleFlight(async () => {
      calls++
      await sleep(50)
      return calls
    })

    const [first, second, third] = await Promise.all([flight.run(), flight.run(), flight.run()])
    expect(calls).toBe(1) // сработал только первый вызов
    expect(first).toBe(1)
    expect(second).toBeUndefined() // повторные вызовы проигнорированы
    expect(third).toBeUndefined()
  })

  it('после завершения операцию можно повторить', async () => {
    let calls = 0
    const flight = useSingleFlight(async () => {
      calls++
      await sleep(10)
    })
    await flight.run()
    await flight.run()
    expect(calls).toBe(2)
  })

  it('pending=true во время выполнения и сбрасывается после (даже при ошибке)', async () => {
    const flight = useSingleFlight(async () => {
      await sleep(10)
      throw new Error('boom')
    })
    const p = flight.run().catch(() => {})
    expect(flight.pending.value).toBe(true)
    await p
    expect(flight.pending.value).toBe(false)
  })
})
