import { beforeAll, describe, expect, it } from 'vitest'
import {
  findGlossEntry,
  findGlossMatches,
  setTextGloss,
} from './glosses'
import type { TextToken } from './analysis/text-tokens'
import {
  lookupDictionaryWordSync,
  preloadPosDictionary,
} from './analysis/pos-dictionary'
import { createTextDocument } from './texts'
import { makeData } from '../test/factories'

describe('setTextGloss', () => {
  it('добавляет пометку и обрезает пробелы', () => {
    const text = createTextDocument('Текст', 'リョウとアキ。', 1)
    const data = makeData({ texts: [text] })

    const next = setTextGloss(data, text.id, ' リョ ', ' Рё ')

    expect(next.texts[0].glosses).toEqual([{ term: 'リョ', gloss: 'Рё' }])
  })

  it('обновляет существующую пометку, не меняя порядок', () => {
    const text = {
      ...createTextDocument('Текст', 'リョウとアキ。', 1),
      glosses: [
        { term: 'リョ', gloss: 'Рё' },
        { term: 'アキ', gloss: 'Аки' },
      ],
    }
    const data = makeData({ texts: [text] })

    const next = setTextGloss(data, text.id, 'アキ', 'Аки-сан')

    expect(next.texts[0].glosses).toEqual([
      { term: 'リョ', gloss: 'Рё' },
      { term: 'アキ', gloss: 'Аки-сан' },
    ])
  })

  it('удаляет пометку пустым переводом', () => {
    const text = {
      ...createTextDocument('Текст', 'リョウ。', 1),
      glosses: [{ term: 'リョ', gloss: 'Рё' }],
    }
    const data = makeData({ texts: [text] })

    const next = setTextGloss(data, text.id, 'リョ', null)

    expect(next.texts[0].glosses).toEqual([])
  })

  it('не трогает другие тексты', () => {
    const first = createTextDocument('Первый', 'リョウ。', 1)
    const second = createTextDocument('Второй', 'リョウ。', 2)
    const data = makeData({ texts: [first, second] })

    const next = setTextGloss(data, first.id, 'リョ', 'Рё')

    expect(next.texts[1]).toBe(second)
  })
})

describe('findGlossMatches', () => {
  it('находит все вхождения пометки', () => {
    const matches = findGlossMatches('リョウとリョ。', [{ term: 'リョ', gloss: 'Рё' }])

    expect(matches).toEqual([
      { start: 0, end: 2, term: 'リョ', gloss: 'Рё' },
      { start: 4, end: 6, term: 'リョ', gloss: 'Рё' },
    ])
  })

  it('при наложении выбирает более длинный фрагмент', () => {
    const matches = findGlossMatches('リョウとリョ。', [
      { term: 'リョ', gloss: 'Рё' },
      { term: 'リョウ', gloss: 'Рё-сан' },
    ])

    expect(matches).toEqual([
      { start: 0, end: 3, term: 'リョウ', gloss: 'Рё-сан' },
      { start: 4, end: 6, term: 'リョ', gloss: 'Рё' },
    ])
  })

  it('пропускает пустые пометки и текст без совпадений', () => {
    expect(findGlossMatches('はい。', [])).toEqual([])
    expect(findGlossMatches('はい。', [{ term: ' ', gloss: 'x' }])).toEqual([])
    expect(findGlossMatches('はい。', [{ term: 'いいえ', gloss: 'нет' }])).toEqual([])
  })
})

beforeAll(async () => {
  await preloadPosDictionary()
})

const word = (
  text: string,
  surface: string,
  base: string,
  pos: string,
): TextToken => {
  const start = text.indexOf(surface)
  return {
    surface,
    base,
    pos,
    start,
    end: start + surface.length,
    kind: 'word',
    known: true,
  }
}

describe('глоссы по лемме', () => {
  it('хранит лемму, часть речи и статью, обновляет и удаляет пометку по форме', () => {
    const body = '食べた。食べます。'
    const tokens = [
      word(body, '食べた', '食べる', '動詞'),
      word(body, '食べます', '食べる', '動詞'),
    ]
    const text = createTextDocument('Текст', body, 1)
    const data = makeData({ texts: [text] })

    const created = setTextGloss(data, text.id, '食べた', 'съел', {
      tokens,
      start: 0,
      end: 3,
    })
    expect(created.texts[0].glosses).toMatchObject([
      {
        term: '食べた',
        gloss: 'съел',
        lemma: '食べる',
        pos: '動詞',
        entryId: 1358280,
        kinds: ['verb'],
      },
    ])

    const updated = setTextGloss(created, text.id, '食べます', 'есть', {
      tokens,
      start: 4,
      end: 8,
    })
    expect(updated.texts[0].glosses).toHaveLength(1)
    expect(updated.texts[0].glosses[0]).toMatchObject({
      term: '食べた',
      gloss: 'есть',
      lemma: '食べる',
    })
    expect(findGlossEntry(updated.texts[0].glosses, '食べます', {
      tokens,
      start: 4,
      end: 8,
    })?.term).toBe('食べた')

    const removed = setTextGloss(updated, text.id, '食べます', null, {
      tokens,
      start: 4,
      end: 8,
    })
    expect(removed.texts[0].glosses).toEqual([])
  })

  it('подсвечивает все формы слова по лемме в исходном написании', () => {
    const body = '食べた。食べます。食べさせられた。'
    const tokens = [
      word(body, '食べた', '食べる', '動詞'),
      word(body, '食べます', '食べる', '動詞'),
      word(body, '食べさせられた', '食べる', '動詞'),
    ]
    const matches = findGlossMatches(
      body,
      [
        {
          term: '食べる',
          gloss: 'есть',
          lemma: '食べる',
          pos: '動詞',
          entryId: 1358280,
          variantIds: [1358280],
          kinds: ['verb'],
        },
      ],
      tokens,
    )

    expect(matches.map((match) => body.slice(match.start, match.end))).toEqual([
      '食べた',
      '食べます',
      '食べさせられた',
    ])
    expect(matches.map((match) => match.gloss)).toEqual([
      'есть',
      'есть',
      'есть',
    ])
  })

  it('не смешивает омонимы и слова с разной частью речи', () => {
    const body = '橋と箸とはし。'
    const tokens = [
      word(body, '橋', '橋', '名詞'),
      word(body, '箸', '箸', '名詞'),
      word(body, 'はし', 'はし', '名詞'),
    ]
    const data = makeData({
      texts: [createTextDocument('Текст', body, 1)],
    })
    const withGloss = setTextGloss(data, data.texts[0].id, '橋', 'мост', {
      tokens,
      start: 0,
      end: 1,
    })
    const matches = findGlossMatches(
      body,
      withGloss.texts[0].glosses,
      tokens,
    )
    expect(matches.map((match) => body.slice(match.start, match.end))).toEqual([
      '橋',
    ])

    const sameSurface = 'こう。こう。'
    const posTokens: TextToken[] = [
      {
        surface: 'こう',
        base: 'こう',
        pos: '名詞',
        start: 0,
        end: 2,
        kind: 'word',
        known: true,
      },
      {
        surface: 'こう',
        base: 'こう',
        pos: '副詞',
        start: 3,
        end: 5,
        kind: 'word',
        known: true,
      },
    ]
    const entry = lookupDictionaryWordSync('こう')
    expect(entry).not.toBeNull()
    const posMatches = findGlossMatches(
      sameSurface,
      [
        {
          term: 'こう',
          gloss: 'так',
          lemma: 'こう',
          pos: '名詞',
          entryId: entry?.id,
          variantIds: entry?.variantIds,
          kinds: entry?.kinds,
        },
      ],
      posTokens,
    )
    expect(
      posMatches.map((match) => sameSurface.slice(match.start, match.end)),
    ).toEqual(['こう'])
    expect(posMatches[0].start).toBe(0)
  })

  it('оставляет приоритет у точного совпадения при той же длине', () => {
    const body = '食べた。'
    const tokens = [word(body, '食べた', '食べる', '動詞')]
    const matches = findGlossMatches(
      body,
      [
        {
          term: '食べる',
          gloss: 'есть',
          lemma: '食べる',
          pos: '動詞',
          entryId: 1358280,
          kinds: ['verb'],
        },
        { term: '食べた', gloss: 'съел' },
      ],
      tokens,
    )

    expect(matches).toEqual([
      { start: 0, end: 3, term: '食べた', gloss: 'съел' },
    ])
  })
})
