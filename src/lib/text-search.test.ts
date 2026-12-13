import { describe, expect, it } from 'vitest'
import type { TextDocument } from '../types'
import {
  normalizeSearchText,
  textMatchesQuery,
  textSearchSnippet,
  textSearchText,
} from './text-search'

function makeText(patch: Partial<TextDocument> = {}): TextDocument {
  return {
    id: 'text-1',
    title: 'Урок',
    body: 'ねこが すわっています。',
    marks: [],
    translations: [],
    glosses: [],
    createdAt: 1,
    ...patch,
  }
}

describe('text-search', () => {
  it('нормализует регистр и пробелы', () => {
    expect(normalizeSearchText('  Foo   Bar ')).toBe('foo bar')
  })

  it('ищет по заголовку, источнику, истории и телу', () => {
    const text = makeText({
      title: 'Прогулка',
      source: 'Учебник',
      body: 'いぬと さんぽ。',
      storyId: 'story-1',
    })

    expect(textSearchText(text, 'Лето')).toContain('прогулка')
    expect(textSearchText(text, 'Лето')).toContain('учебник')
    expect(textSearchText(text, 'Лето')).toContain('лето')
    expect(textMatchesQuery(text, 'ПРОГУЛКА')).toBe(true)
    expect(textMatchesQuery(text, 'учебник')).toBe(true)
    expect(textMatchesQuery(text, 'лето', 'Лето')).toBe(true)
    expect(textMatchesQuery(text, 'さんぽ')).toBe(true)
    expect(textMatchesQuery(text, 'ねこ')).toBe(false)
  })

  it('не срабатывает на пустой запрос', () => {
    expect(textMatchesQuery(makeText(), '   ')).toBe(false)
  })

  it('показывает короткий текст целиком', () => {
    expect(textSearchSnippet(makeText(), 'ねこ')).toBe('ねこが すわっています。')
  })

  it('вырезает фрагмент вокруг совпадения', () => {
    const body = `${'あ'.repeat(100)} ねこ ${'い'.repeat(300)}`
    const snippet = textSearchSnippet(makeText({ body }), 'ねこ')
    expect(snippet).toContain('ねこ')
    expect(snippet.startsWith('…')).toBe(true)
    expect(snippet.endsWith('…')).toBe(true)
  })

  it('обрезает длинный текст без совпадения', () => {
    const body = 'い'.repeat(400)
    const snippet = textSearchSnippet(makeText({ body }), 'ねこ')
    expect(snippet).toHaveLength(181)
    expect(snippet.endsWith('…')).toBe(true)
  })
})
