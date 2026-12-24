import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(process.cwd(), 'docs')
const pages = {
  en: { file: resolve(root, 'index.html'), lang: 'en' },
  ru: { file: resolve(root, 'ru/index.html'), lang: 'ru' },
}

function readPage(file: string): string {
  return readFileSync(file, 'utf8')
}

function ids(html: string): string[] {
  return [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1])
}

function localRefs(html: string, baseDir: string): string[] {
  return [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((ref) => !/^(?:https?:|#|mailto:|\.{1,2}\/?$)/.test(ref))
    .map((ref) => resolve(baseDir, ref.split('?')[0]))
}

describe('landing pages', () => {
  it('обе языковые версии содержат одни и те же основные секции и id', () => {
    const en = readPage(pages.en.file)
    const ru = readPage(pages.ru.file)
    expect(en).toContain('<html lang="en">')
    expect(ru).toContain('<html lang="ru">')

    const enIds = new Set(ids(en))
    const ruIds = new Set(ids(ru))
    const required = [
      'inside',
      'study',
      'modes',
      'kana',
      'cards',
      'library',
      'data',
      'progress',
      'about',
      'download',
    ]
    for (const id of required) {
      expect(enIds.has(id)).toBe(true)
      expect(ruIds.has(id)).toBe(true)
    }
    expect([...enIds].sort()).toEqual([...ruIds].sort())
  })

  it('содержит новые интерактивные блоки и не ссылается на старый Zen-раздел', () => {
    for (const { file } of Object.values(pages)) {
      const html = readPage(file)
      for (const hook of [
        'data-rating-demo',
        'data-typing-demo',
        'data-kanji-explorer',
        'data-reader-demo',
        'data-kana-demo',
        'data-trash-demo',
        'data-sets-demo',
        'data-problems-demo',
        'data-deck-settings-demo',
        'data-comfort-demo',
      ]) {
        expect(html).toContain(hook)
      }
      expect((html.match(/data-tilt/g) ?? []).length).toBeGreaterThanOrEqual(4)
      expect(html).not.toContain('id="zen"')
      expect(html).not.toContain('zen.png')
    }
    const ru = readPage(pages.ru.file).toLowerCase()
    const ruTitle = ru.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ''
    const ruH1 = ru.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] ?? ''
    expect(ruTitle).not.toContain('по карточкам')
    expect(ruH1).not.toContain('по карточкам')
  })

  it('все локальные ассеты и ссылки существуют', () => {
    for (const { file } of Object.values(pages)) {
      const html = readPage(file)
      for (const target of localRefs(html, dirname(file))) {
        expect(existsSync(target), target).toBe(true)
      }
    }
  })

  it('в каждой странице id уникальны', () => {
    for (const { file } of Object.values(pages)) {
      const list = ids(readPage(file))
      expect(new Set(list).size).toBe(list.length)
    }
  })
})
