import { describe, expect, it } from 'vitest'
import { buildCustomStudyQueue, presetOptions } from './custom-study'
import type { CustomStudyOptions } from '../types'
import { makeCard, makeData, makeDeck, makeSrs } from '../test/factories'

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime()
const DAY = 86_400_000

const decks = [
  makeDeck({ id: 'kana', defaultTemplate: 'kana' }),
  makeDeck({ id: 'kanji', defaultTemplate: 'kanji' }),
]

const cards = [
  makeCard({
    id: 'hira',
    deckId: 'kana',
    template: 'kana',
    front: 'ひらがな',
    script: 'hiragana',
    order: 1,
  }),
  makeCard({
    id: 'kata',
    deckId: 'kana',
    template: 'kana',
    front: 'カタカナ',
    script: 'katakana',
    order: 2,
  }),
  makeCard({
    id: 'mixed',
    deckId: 'kana',
    template: 'kana',
    front: 'ひらがなとカタカナ',
    script: 'mixed',
    order: 3,
  }),
  makeCard({
    id: 'no-script',
    deckId: 'kana',
    template: 'kana',
    front: 'ひみつ',
    order: 4,
  }),
  makeCard({
    id: 'kanji',
    deckId: 'kanji',
    template: 'kanji',
    front: '食',
    script: undefined,
    order: 5,
  }),
  makeCard({
    id: 'suspended',
    deckId: 'kana',
    template: 'kana',
    suspended: true,
    order: 6,
  }),
  makeCard({
    id: 'due',
    deckId: 'kana',
    template: 'kana',
    order: 7,
    srs: makeSrs({ introduced: true, due: NOW - DAY, interval: 4 }),
  }),
  makeCard({
    id: 'mistake',
    deckId: 'kana',
    template: 'kana',
    order: 8,
    srs: makeSrs({ introduced: true, due: NOW + DAY, lastMistakeAt: NOW - 2 * DAY }),
  }),
  makeCard({
    id: 'problem',
    deckId: 'kana',
    template: 'kana',
    order: 9,
    tags: ['еда'],
    srs: makeSrs({ introduced: true, due: NOW + DAY, lapses: 2, interval: 30 }),
  }),
]

const data = makeData({ decks, cards })

function queue(options: Partial<CustomStudyOptions> = {}) {
  const result = buildCustomStudyQueue(
    data.cards,
    data.decks,
    { deckId: 'all', status: 'all', kind: 'all', limit: 0, ...options },
    NOW,
  )
  return result.map((item) => item.cardId)
}

describe('buildCustomStudyQueue', () => {
  it('по умолчанию берёт все неудалённые и неотложенные карточки', () => {
    const ids = queue()
    expect(ids).toContain('hira')
    expect(ids).toContain('kanji')
    expect(ids).not.toContain('suspended')
  })

  it('фильтрует по колоде', () => {
    expect(queue({ deckId: 'kanji' })).toEqual(['kanji'])
  })

  it('фильтрует по типу', () => {
    expect(queue({ kind: 'kanji' })).toEqual(['kanji'])
    expect(queue({ kind: 'kana' })).not.toContain('kanji')
  })

  it('фильтрует по шаблону слова и глагола', () => {
    const decks = [
      makeDeck({ id: 'words', defaultTemplate: 'word' }),
      makeDeck({ id: 'verbs', defaultTemplate: 'verb' }),
    ]
    const cards = [
      makeCard({ id: 'word', deckId: 'words', template: 'word' }),
      makeCard({ id: 'verb', deckId: 'verbs', template: 'verb' }),
    ]
    const data = makeData({ decks, cards })
    const queue = buildCustomStudyQueue(
      data.cards,
      data.decks,
      { deckId: 'all', status: 'all', kind: 'verb', limit: 0 },
      NOW,
    )

    expect(queue.map((item) => item.cardId)).toEqual(['verb'])
  })

  it('фильтрует новые, просроченные и ошибки', () => {
    expect(queue({ status: 'new' })).toEqual(
      expect.arrayContaining(['hira', 'kata', 'mixed', 'no-script']),
    )
    expect(queue({ status: 'new' })).not.toContain('due')
    expect(queue({ status: 'overdue' })).toEqual(['due'])
    expect(queue({ status: 'mistakes' })).toEqual(['mistake'])
  })

  it('находит проблемные карточки', () => {
    const ids = queue({ status: 'problems' })
    expect(ids).toContain('problem')
    expect(ids).toContain('mistake')
    expect(ids).not.toContain('hira')
  })

  it('фильтрует по тегу', () => {
    expect(queue({ tag: 'еда' })).toEqual(['problem'])
  })

  it('оставляет карточки только из изученных знаков', () => {
    const decks = [
      makeDeck({ id: 'chars', defaultTemplate: 'kana' }),
      makeDeck({ id: 'words', defaultTemplate: 'word' }),
    ]
    const learned = makeSrs({
      introduced: true,
      due: NOW + DAY,
      interval: 10,
      lastRating: 'easy',
    })
    const cards = [
      makeCard({ id: 'ne', deckId: 'chars', template: 'kana', front: 'ね', srs: learned }),
      makeCard({ id: 'ko', deckId: 'chars', template: 'kana', front: 'こ', srs: learned }),
      makeCard({
        id: 'n',
        deckId: 'chars',
        template: 'kana',
        front: 'ん',
        srs: makeSrs(),
      }),
      makeCard({ id: 'cat', deckId: 'chars', template: 'kanji', front: '猫', srs: learned }),
      makeCard({ id: 'neko', deckId: 'words', template: 'word', front: 'ねこ' }),
      makeCard({ id: 'nen', deckId: 'words', template: 'word', front: 'ねん' }),
      makeCard({ id: 'cat-word', deckId: 'words', template: 'word', front: '猫' }),
      makeCard({ id: 'cat-dog', deckId: 'words', template: 'word', front: '猫犬' }),
    ]
    const data = makeData({ decks, cards })
    const ids = buildCustomStudyQueue(
      data.cards,
      data.decks,
      { deckId: 'all', status: 'all', kind: 'all', knownCharsOnly: true, limit: 0 },
      NOW,
    ).map((item) => item.cardId)

    expect(ids).toEqual(expect.arrayContaining(['ne', 'ko', 'cat', 'neko', 'cat-word']))
    expect(ids).not.toContain('n')
    expect(ids).not.toContain('nen')
    expect(ids).not.toContain('cat-dog')
  })

  it('фильтрует по письменности', () => {
    expect(queue({ script: 'hiragana' })).toEqual(
      expect.arrayContaining(['hira', 'no-script']),
    )
    expect(queue({ script: 'hiragana' })).not.toContain('kata')
    expect(queue({ script: 'hiragana' })).not.toContain('mixed')
    expect(queue({ script: 'katakana' })).toEqual(['kata'])
  })

  it('не применяет письменность к типу «кандзи»', () => {
    expect(queue({ kind: 'kanji', script: 'hiragana' })).toEqual(['kanji'])
  })

  it('ограничивает размер набора', () => {
    expect(queue({ limit: 2 })).toHaveLength(2)
  })

  it('сортирует по колодам и порядку', () => {
    const ids = queue({ order: 'deck' })
    const kanjiIndex = ids.indexOf('kanji')
    expect(kanjiIndex).toBeGreaterThan(ids.indexOf('hira'))
  })
})

describe('presetOptions', () => {
  it('собирает готовые наборы', () => {
    expect(presetOptions('overdue')).toMatchObject({ status: 'overdue', limit: 0 })
    expect(presetOptions('new')).toMatchObject({ status: 'new', limit: 0 })
    expect(presetOptions('jlpt5')).toMatchObject({ jlpt: 5, limit: 50 })
    expect(presetOptions('kanji')).toMatchObject({ kind: 'kanji', limit: 50 })
    expect(presetOptions('problems')).toMatchObject({ status: 'problems', limit: 0 })
    expect(presetOptions('mistakes')).toMatchObject({ status: 'mistakes', limit: 50 })
    expect(presetOptions('knownCharacters')).toMatchObject({
      knownCharsOnly: true,
      status: 'all',
      kind: 'all',
      limit: 0,
    })
  })
})
