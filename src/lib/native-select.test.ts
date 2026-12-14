import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function walk(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) files.push(...walk(full))
    else files.push(full)
  }
  return files
}

describe('выпадающие списки', () => {
  it('везде используют Select, нативного select нет', () => {
    const files = walk(SRC).filter(
      (file) =>
        file.endsWith('.tsx') &&
        !file.endsWith('.test.tsx') &&
        !file.endsWith(path.join('components', 'Select.tsx')),
    )
    const offenders = files.filter((file) =>
      /<select(?:\s|>)/.test(readFileSync(file, 'utf8')),
    )
    expect(offenders).toEqual([])
  })
})
