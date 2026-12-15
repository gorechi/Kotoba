import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const STYLES_DIR = join(process.cwd(), 'src', 'styles')
const BASE_CSS = readFileSync(join(STYLES_DIR, 'base.css'), 'utf8')
const DESIGN = readFileSync(join(process.cwd(), 'docs', 'DESIGN.md'), 'utf8')

function tokens(block: string): Map<string, string> {
  const map = new Map<string, string>()
  for (const match of block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) {
    map.set(`--${match[1]}`, match[2].trim())
  }
  return map
}

const rootBlock = BASE_CSS.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? ''
const darkBlock =
  BASE_CSS.match(/\[data-theme='dark'\]\s*\{([\s\S]*?)\}/)?.[1] ?? ''
const rootTokens = tokens(rootBlock)
const darkTokens = tokens(darkBlock)

const COLOR_TOKENS = [
  '--bg',
  '--bg-deep',
  '--surface',
  '--surface-2',
  '--text',
  '--text-soft',
  '--muted',
  '--line',
  '--line-strong',
  '--accent',
  '--accent-ink',
  '--accent-soft',
  '--on-accent',
  '--scrim',
  '--scrim-strong',
  '--green',
  '--amber',
  '--red',
  '--blue',
  '--heat-0',
  '--heat-1',
  '--heat-2',
  '--heat-3',
  '--heat-4',
  '--shadow-sm',
  '--shadow-md',
]

describe('системная палитра', () => {
  it('задаёт все цветовые токены в обеих темах', () => {
    for (const token of COLOR_TOKENS) {
      expect(rootTokens.has(token), `${token} в :root`).toBe(true)
      expect(darkTokens.has(token), `${token} в тёмной теме`).toBe(true)
    }
  })

  it('описывает все цветовые токены в DESIGN.md', () => {
    for (const token of COLOR_TOKENS) {
      expect(DESIGN).toContain(`\`${token}\``)
    }
  })

  it('не использует литеральные цвета вне base.css', () => {
    const literal = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/
    const offenders: string[] = []
    for (const file of readdirSync(STYLES_DIR)) {
      if (!file.endsWith('.css') || file === 'base.css') continue
      const lines = readFileSync(join(STYLES_DIR, file), 'utf8').split(/\r?\n/)
      lines.forEach((line, index) => {
        const code = line.replace(/\/\*.*?\*\//g, '')
        if (literal.test(code)) {
          offenders.push(`${file}:${index + 1}: ${line.trim()}`)
        }
      })
    }
    expect(offenders).toEqual([])
  })
})
