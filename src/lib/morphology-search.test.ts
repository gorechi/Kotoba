import { beforeAll, describe, expect, it } from 'vitest'
import type { TextDocument } from '../types'
import { preloadPosDictionary } from './analysis/pos-dictionary'
import {
  hasJapaneseText,
  searchLibraryMorphology,
} from './morphology-search'

function makeText(patch: Partial<TextDocument> = {}): TextDocument {
  return {
    id: 'text-1',
    title: 'Текст',
    body: '',
    marks: [],
    translations: [],
    glosses: [],
    createdAt: 1,
    ...patch,
  }
}

beforeAll(async () => {
  await preloadPosDictionary()
})

describe('searchLibraryMorphology', () => {
  it('находит формы одного слова по запросу в другой форме', async () => {
    const texts = [
      makeText({ id: 'base', body: '毎日食べる。' }),
      makeText({ id: 'past', body: '昨日食べた。' }),
      makeText({ id: 'other', body: '水を飲む。' }),
    ]

    const result = await searchLibraryMorphology(texts, '食べました')

    expect(result.active).toBe(true)
    expect([...result.matches.keys()].sort()).toEqual(['base', 'past'])
    const match = result.matches.get('past')?.[0]
    expect(match).toMatchObject({
      start: 2,
      end: 5,
      reason: { type: 'lemma', term: '食べる' },
    })
    expect(texts[1].body.slice(match?.start, match?.end)).toBe('食べた')
  })

  it('находит вежливую форму по словарной лемме', async () => {
    const texts = [
      makeText({ id: 'thanks', body: 'いただく。' }),
      makeText({ id: 'other', body: '食べる。' }),
    ]

    const result = await searchLibraryMorphology(texts, 'いただきます')

    expect([...result.matches.keys()]).toEqual(['thanks'])
    expect(result.matches.get('thanks')?.[0].reason).toEqual({
      type: 'lemma',
      term: 'いただく',
    })
  })

  it('ищет по чтению', async () => {
    const texts = [makeText({ id: 'eat', body: '食べる。' })]

    const result = await searchLibraryMorphology(texts, 'たべました')

    expect(result.matches.get('eat')?.[0]).toMatchObject({
      reason: { type: 'reading', term: 'たべる' },
    })
  })

  it('сопоставляет фразу как последовательность слов', async () => {
    const texts = [
      makeText({ id: 'ok', body: 'コーヒーを飲みました。' }),
      makeText({ id: 'reordered', body: '飲むコーヒーを。' }),
      makeText({ id: 'only', body: 'コーヒー。' }),
    ]

    const result = await searchLibraryMorphology(texts, 'コーヒーを飲みます')

    expect([...result.matches.keys()]).toEqual(['ok'])
    const match = result.matches.get('ok')?.[0]
    expect(texts[0].body.slice(match?.start, match?.end)).toBe(
      'コーヒーを飲みました',
    )
    expect(match?.reason).toEqual({
      type: 'lemma',
      term: 'コーヒー, 飲む',
    })
  })

  it('не считает подстроку морфологическим совпадением', async () => {
    const texts = [
      makeText({ id: 'food', body: '食べ物。' }),
      makeText({ id: 'eat', body: '食べる。' }),
    ]

    const result = await searchLibraryMorphology(texts, '食べ')

    expect(result.matches.has('food')).toBe(false)
    expect(result.matches.has('eat')).toBe(true)
  })

  it('не активирует морфологический режим для неизвестного слова', async () => {
    const result = await searchLibraryMorphology(
      [makeText({ body: 'ぱぱます。' })],
      'ぱぱます',
    )
    expect(result.active).toBe(false)
    expect(result.matches.size).toBe(0)
  })

  it('обновляет индекс после изменения текста', async () => {
    const original = makeText({ id: 'same', body: '食べた。' })
    const first = await searchLibraryMorphology([original], '食べました')
    expect(first.matches.has('same')).toBe(true)

    const edited = { ...original, body: '飲んだ。' }
    const second = await searchLibraryMorphology([edited], '食べました')
    expect(second.matches.has('same')).toBe(false)
  })

  it('распознаёт японский запрос', () => {
    expect(hasJapaneseText('食べました')).toBe(true)
    expect(hasJapaneseText('Урок')).toBe(false)
  })
})
