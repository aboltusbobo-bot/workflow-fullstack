// Архитектурные границы как тесты: правила зависимостей из docs/ARCHITECTURE.md
// проверяются автоматически, а не только «на словах».

import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = join(__dirname, '..', '..')

function listFiles(dir: string, exts: string[]): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...listFiles(full, exts))
    else if (exts.some((e) => entry.endsWith(e))) out.push(full)
  }
  return out
}

function importsOf(file: string): string[] {
  const src = readFileSync(file, 'utf-8')
  const result: string[] = []
  // import ... from '...' / export ... from '...' / import('...')
  for (const m of src.matchAll(/(?:import|export)[^'"]*from\s+['"]([^'"]+)['"]/g)) result.push(m[1]!)
  for (const m of src.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) result.push(m[1]!)
  return result
}

describe('архитектурные границы', () => {
  it('shared/ не зависит от Vue, Pinia, h3 и Nitro — чистый переносимый код', () => {
    const files = listFiles(join(ROOT, 'shared'), ['.ts'])
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      for (const imp of importsOf(file)) {
        expect(imp, `${relative(ROOT, file)} → ${imp}`).not.toMatch(/^(vue|pinia|h3|nitropack|#imports|#app|~\/|@vue)/)
      }
    }
  })

  it('app/ не импортирует server/ (ни db, ни auth, ни services)', () => {
    const files = listFiles(join(ROOT, 'app'), ['.ts', '.vue'])
    for (const file of files) {
      for (const imp of importsOf(file)) {
        expect(imp, `${relative(ROOT, file)} → ${imp}`).not.toMatch(/server\/(db|auth|services|api)/)
      }
    }
  })

  it('домены app/features не импортируют друг друга — обмен только через composables/ и shared/', () => {
    const base = join(ROOT, 'app', 'features')
    const files = listFiles(base, ['.ts', '.vue'])
    for (const file of files) {
      const domain = relative(base, file).split(/[\\/]/)[0]!
      for (const imp of importsOf(file)) {
        const m = imp.match(/features\/([^/\\]+)/)
        if (m) expect(m[1], `${relative(ROOT, file)} → ${imp}`).toBe(domain)
      }
    }
  })

  it('API-хендлеры server/api — тонкие адаптеры: SQL только в services/ и db/', () => {
    const files = listFiles(join(ROOT, 'server', 'api'), ['.ts'])
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      for (const imp of importsOf(file)) {
        expect(imp, `${relative(ROOT, file)} → ${imp}`).not.toMatch(/db\/pool/)
      }
    }
  })
})
