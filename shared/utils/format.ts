// Чистые функции форматирования — без зависимостей от Vue/Nitro,
// одинаково работают на сервере (SSR) и в браузере.

/**
 * Дата и время в UTC в виде «ДД.ММ.ГГГГ, ЧЧ:ММ».
 * Локальное форматирование давало hydration mismatch: сервер и клиент
 * могут быть в разных часовых поясах, поэтому форматируем строго в UTC.
 */
export function formatDateUtc(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}
