import { beforeAll, describe, expect, it } from 'vitest'
import {
  buildTextMarks,
  cardsForTextSearch,
  cardsMatchingText,
  mergeTextMarks,
  sameMarks,
} from './text-marks'
import { makeCard, makeDeck } from '../test/factories'
import { analyze } from './analysis/analyzer'
import { preloadPosDictionary } from './analysis/pos-dictionary'
import { buildTextTokens, type TextToken } from './analysis/text-tokens'

async function tokensOf(text: string): Promise<TextToken[]> {
  return buildTextTokens(await analyze(text), text)
}

describe('cardsForTextSearch', () => {
  it('исключает стандартные хирагану и катакану, но оставляет кандзи и свои колоды', () => {
    const decks = [
      makeDeck({ id: 'hiragana', builtin: true, defaultTemplate: 'kana' }),
      makeDeck({ id: 'katakana', builtin: true, defaultTemplate: 'kana' }),
      makeDeck({ id: 'kanji', builtin: true, defaultTemplate: 'kanji' }),
      makeDeck({ id: 'custom', builtin: false, defaultTemplate: 'word' }),
    ]
    const cards = [
      makeCard({ id: 'hira', deckId: 'hiragana' }),
      makeCard({ id: 'kata', deckId: 'katakana' }),
      makeCard({ id: 'kanji', deckId: 'kanji' }),
      makeCard({ id: 'custom', deckId: 'custom' }),
    ]

    expect(cardsForTextSearch(cards, decks).map((card) => card.id)).toEqual([
      'kanji',
      'custom',
    ])
  })
})

describe('buildTextMarks', () => {
  it('находит все вхождения и группирует карточки с одинаковым написанием', () => {
    const cards = [
      makeCard({ id: 'card-1', front: 'はい' }),
      makeCard({ id: 'card-2', front: 'はい' }),
    ]

    const marks = buildTextMarks('はい、はい', cards)

    expect(marks).toHaveLength(2)
    expect(marks[0]).toMatchObject({ start: 0, end: 2, cardIds: ['card-1', 'card-2'] })
    expect(marks[1]).toMatchObject({ start: 3, end: 5, cardIds: ['card-1', 'card-2'] })
  })

  it('предпочитает более длинную фразу', () => {
    const cards = [
      makeCard({ id: 'japan', front: '日本' }),
      makeCard({ id: 'japanese', front: '日本語' }),
    ]

    const marks = buildTextMarks('日本語', cards)

    expect(marks).toEqual([{ start: 0, end: 3, cardIds: ['japanese'] }])
  })

  it('возвращает пустой список без совпадений или карточек', () => {
    expect(buildTextMarks('こんにちは', [])).toEqual([])
    expect(buildTextMarks('こんにちは', [makeCard({ front: 'はい' })])).toEqual([])
  })

  it('не находит карточку внутри другого слова', () => {
    const cards = [makeCard({ id: 'water', front: '水' })]

    expect(buildTextMarks('水曜日', cards)).toEqual([])

    const marks = buildTextMarks('水を飲む', cards)
    expect(marks).toEqual([{ start: 0, end: 1, cardIds: ['water'] }])
  })

  it('находит карточку-фразу из нескольких слов', () => {
    const cards = [makeCard({ id: 'boy', front: '男の子' })]

    expect(buildTextMarks('男の子がいる', cards)).toEqual([
      { start: 0, end: 3, cardIds: ['boy'] },
    ])
  })

  it('находит глагол и прилагательное в изменённой форме', () => {
    const go = makeCard({ id: 'go', front: '行く' })
    const eat = makeCard({ id: 'eat', front: '食べる' })
    const high = makeCard({ id: 'high', front: '高い' })

    expect(buildTextMarks('行きました', [go])).toEqual([
      { start: 0, end: 5, cardIds: ['go'] },
    ])
    expect(buildTextMarks('食べています', [eat])).toEqual([
      { start: 0, end: 6, cardIds: ['eat'] },
    ])
    expect(buildTextMarks('高かった', [high])).toEqual([
      { start: 0, end: 4, cardIds: ['high'] },
    ])
    expect(buildTextMarks('食べてしまった', [eat])).toEqual([
      { start: 0, end: 7, cardIds: ['eat'] },
    ])

    const good = makeCard({ id: 'good', front: 'いい' })
    expect(buildTextMarks('よかった', [good])).toEqual([
      { start: 0, end: 4, cardIds: ['good'] },
    ])
  })

  it('деинфлектирует два глагола подряд', () => {
    const go = makeCard({ id: 'go', front: '行く' })
    const come = makeCard({ id: 'come', front: '来る' })

    expect(buildTextMarks('行って来ます', [go, come])).toEqual([
      { start: 0, end: 3, cardIds: ['go'] },
      { start: 3, end: 6, cardIds: ['come'] },
    ])
  })

  it('не путает существительные с похожими глаголами', () => {
    expect(buildTextMarks('銀行', [makeCard({ front: '行く' })])).toEqual([])
    expect(buildTextMarks('食べ物', [makeCard({ front: '食べる' })])).toEqual([])
    expect(buildTextMarks('切手', [makeCard({ front: '切る' })])).toEqual([])
    expect(buildTextMarks('行く', [makeCard({ front: '行い' })])).toEqual([])
  })

  it('не начинает разбор со служебных обломков внутри слова', () => {
    const suru = makeCard({ id: 'suru', front: 'する' })

    expect(buildTextMarks('行きました', [suru])).toEqual([])
    expect(buildTextMarks('学生でした', [suru])).toEqual([])
    expect(buildTextMarks('何をした', [suru])).toEqual([
      { start: 2, end: 4, cardIds: ['suru'] },
    ])
  })

  it('учитывает границы слов из токенизации и не режет слово карточкой', async () => {
    const text = '食べた。'
    const tokens = buildTextTokens(await analyze(text), text)
    const eat = makeCard({ id: 'eat', front: '食べる' })
    const kanji = makeCard({ id: 'kanji', front: '食' })

    expect(buildTextMarks(text, [kanji], tokens)).toEqual([])
    expect(buildTextMarks(text, [eat], tokens)).toEqual([
      { start: 0, end: 3, cardIds: ['eat'] },
    ])
  })

  it('не ставит пометку на кусок формы и расширяет пометку до всего слова', async () => {
    const text = '着きました。'
    const tokens = buildTextTokens(await analyze(text), text)
    const shita = makeCard({ id: 'shita', front: 'した' })
    const arrive = makeCard({ id: 'arrive', front: '着く' })

    expect(buildTextMarks(text, [shita], tokens)).toEqual([])
    expect(buildTextMarks(text, [arrive], tokens)).toEqual([
      { start: 0, end: 5, cardIds: ['arrive'] },
    ])
  })

  it('не ставит пометку на связку внутри слова с суффиксом', async () => {
    const text = '工事中で、'
    const tokens = buildTextTokens(await analyze(text), text)
    const de = makeCard({ id: 'de', front: 'で' })
    const construction = makeCard({ id: 'construction', front: '工事中' })

    expect(buildTextMarks(text, [de], tokens)).toEqual([
      { start: 3, end: 4, cardIds: ['de'] },
    ])
    expect(buildTextMarks(text, [construction], tokens)).toEqual([
      { start: 0, end: 3, cardIds: ['construction'] },
    ])
  })

  it('выравнивает автоматические пометки по границам слов', async () => {
    const text = '着きました。駅で待ちましたが、来ません。'
    const tokens = buildTextTokens(await analyze(text), text)
    const cards = ['した', 'せん', 'が', 'で'].map((front, index) =>
      makeCard({ id: `card-${index}`, front }),
    )
    const marks = buildTextMarks(text, cards, tokens)
    const boundaries = new Set([
      ...tokens.map((token) => token.start),
      text.length,
    ])

    expect(marks.every((mark) => boundaries.has(mark.start))).toBe(true)
    expect(marks.every((mark) => boundaries.has(mark.end))).toBe(true)
    expect(marks.map((mark) => text.slice(mark.start, mark.end))).toEqual([
      'で',
      'が',
    ])
  })

  it('точное совпадение важнее деинфлексии', () => {
    const student = makeCard({ id: 'student', front: '学生' })

    expect(buildTextMarks('学生でした', [student])).toEqual([
      { start: 0, end: 2, cardIds: ['student'] },
    ])
  })

  it('ищет карточки по изменённой форме для панели слова', () => {
    const go = makeCard({ id: 'go', front: '行く' })
    const exact = makeCard({ id: 'exact', front: 'はい' })

    expect(cardsMatchingText('行きました', [go]).map((card) => card.id)).toEqual([
      'go',
    ])
    expect(cardsMatchingText('行きました。', [go]).map((card) => card.id)).toEqual([
      'go',
    ])
    expect(cardsMatchingText('はい', [exact]).map((card) => card.id)).toEqual([
      'exact',
    ])
    expect(cardsMatchingText('はい。', [exact]).map((card) => card.id)).toEqual([
      'exact',
    ])
    expect(cardsMatchingText('食べ物', [makeCard({ front: '食べる' })])).toEqual(
      [],
    )
  })
})

describe('buildTextMarks: словарь', () => {
  beforeAll(async () => {
    await preloadPosDictionary()
  })

  it('находит карточки по словарной лемме токена', async () => {
    const eat = makeCard({ id: 'eat', front: '食べる' })
    const go = makeCard({ id: 'go', front: '行く' })

    for (const [text, card] of [
      ['食べた。', eat],
      ['行きました。', go],
    ] as const) {
      const tokens = await tokensOf(text)
      expect(buildTextMarks(text, [card], tokens)).toEqual([
        { start: 0, end: text.length - 1, cardIds: [card.id] },
      ])
    }
  })

  it('находит словоформу, которую не разбирает деинфлектор', async () => {
    const text = '食べちゃった。'
    const tokens = await tokensOf(text)
    const eat = makeCard({ id: 'eat', front: '食べる' })

    expect(buildTextMarks(text, [eat], tokens)).toEqual([
      { start: 0, end: 6, cardIds: ['eat'] },
    ])
  })

  it('не связывает частицы и служебные слова с карточками через словарь', async () => {
    const text = '学生でした。'
    const tokens = await tokensOf(text)
    const cards = [
      makeCard({ id: 'desu', front: 'です' }),
      makeCard({ id: 'ta', front: 'た' }),
    ]

    expect(buildTextMarks(text, cards, tokens)).toEqual([])
  })

  it('оставляет все подходящие карточки при нескольких леммах', async () => {
    const text = 'よかった。'
    const tokens = await tokensOf(text)
    const cards = [
      makeCard({ id: 'ii', front: 'いい' }),
      makeCard({ id: 'yoi', front: 'よい' }),
    ]
    const marks = buildTextMarks(text, cards, tokens)

    expect(marks).toHaveLength(1)
    expect(marks[0]).toMatchObject({ start: 0, end: 4 })
    expect(marks[0].cardIds).toEqual(expect.arrayContaining(['ii', 'yoi']))
  })

  it('сохраняет смещения токенов в исходном тексте', async () => {
    const text = '  食べた！'
    const tokens = await tokensOf(text)
    const eat = makeCard({ id: 'eat', front: '食べる' })

    const marks = buildTextMarks(text, [eat], tokens)
    expect(marks).toEqual([{ start: 2, end: 5, cardIds: ['eat'] }])
    expect(text.slice(marks[0].start, marks[0].end)).toBe('食べた')
  })
})

describe('mergeTextMarks', () => {
  it('ручная пометка важнее перекрывающейся автоматической', () => {
    const automatic = [{ start: 0, end: 3, cardIds: ['phrase'] }]
    const manual = [{ start: 0, end: 1, cardIds: ['word'], manual: true }]

    expect(mergeTextMarks(automatic, manual)).toEqual(manual)
  })

  it('оставляет автоматические пометки вне ручных', () => {
    const automatic = [
      { start: 0, end: 2, cardIds: ['first'] },
      { start: 3, end: 5, cardIds: ['second'] },
      { start: 6, end: 8, cardIds: ['third'] },
    ]
    const manual = [{ start: 1, end: 4, cardIds: ['manual'], manual: true }]

    expect(mergeTextMarks(automatic, manual)).toEqual([
      manual[0],
      { start: 6, end: 8, cardIds: ['third'] },
    ])
  })
})

describe('sameMarks', () => {
  it('сравнивает границы, карточки и признак ручной пометки', () => {
    const mark = { start: 0, end: 2, cardIds: ['card-1'] }
    expect(sameMarks([mark], [{ ...mark }])).toBe(true)
    expect(sameMarks([mark], [{ ...mark, manual: true }])).toBe(false)
    expect(sameMarks([mark], [{ ...mark, end: 3 }])).toBe(false)
  })
})
