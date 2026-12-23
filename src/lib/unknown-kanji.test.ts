import { describe, expect, it } from 'vitest'
import { buildUnknownKanjiIndex } from './unknown-kanji'
import { makeCard } from '../test/factories'

describe('buildUnknownKanjiIndex', () => {
  it('находит кандзи из слов, для которых ещё нет карточек', () => {
    const cards = [
      makeCard({ id: 'water', template: 'word', front: '水', createdAt: 1 }),
      makeCard({ id: 'swim', template: 'verb', front: '水泳', createdAt: 2 }),
      makeCard({ id: 'fire', template: 'kanji', front: '火', createdAt: 3 }),
      makeCard({ id: 'fireword', template: 'word', front: '火事', createdAt: 4 }),
    ]

    const index = buildUnknownKanjiIndex(cards)

    expect(index.entries.map((entry) => entry.kanji)).toEqual(['水', '泳', '事'])
    expect(index.entries[0].cards.map((card) => card.id)).toEqual(['water', 'swim'])
    expect(index.entries[1].cards.map((card) => card.id)).toEqual(['swim'])
    expect(index.entries[2].cards.map((card) => card.id)).toEqual(['fireword'])
    expect(index.unknownByCard.get('water')).toEqual(['水'])
    expect(index.unknownByCard.get('swim')).toEqual(['水', '泳'])
    expect(index.unknownByCard.get('fireword')).toEqual(['事'])
    expect(index.unknownByCard.has('fire')).toBe(false)
  })

  it('учитывает написание кандзи из kanjiForm, а не только front', () => {
    const cards = [
      makeCard({
        id: 'water',
        template: 'word',
        front: 'みず',
        kanaForm: 'みず',
        kanjiForm: '水',
      }),
    ]

    expect(buildUnknownKanjiIndex(cards).entries.map((entry) => entry.kanji)).toEqual(['水'])
  })

  it('не считает кандзи отсутствующим, если карточка есть в любой колоде', () => {
    const cards = [
      makeCard({ id: 'water', template: 'word', front: '水' }),
      makeCard({ id: 'kanji', template: 'kanji', front: ' 水 ', deckId: 'other' }),
    ]

    expect(buildUnknownKanjiIndex(cards).entries).toEqual([])
  })

  it('игнорирует кану, фразы и карточки кандзи', () => {
    const cards = [
      makeCard({ id: 'kana', template: 'kana', front: 'あ' }),
      makeCard({ id: 'phrase', template: 'phrase', front: '水を飲む' }),
      makeCard({ id: 'kanji', template: 'kanji', front: '水' }),
    ]

    const index = buildUnknownKanjiIndex(cards)
    expect(index.entries).toEqual([])
    expect(index.unknownByCard.size).toBe(0)
  })

  it('сортирует по числу слов, затем по первому появлению', () => {
    const cards = [
      makeCard({ id: 'w1', template: 'word', front: '火', createdAt: 10 }),
      makeCard({ id: 'w2', template: 'word', front: '水', createdAt: 20 }),
      makeCard({ id: 'w3', template: 'verb', front: '水泳', createdAt: 30 }),
      makeCard({ id: 'w4', template: 'word', front: '火山', createdAt: 40 }),
    ]

    const entries = buildUnknownKanjiIndex(cards).entries
    expect(entries.map((entry) => entry.kanji)).toEqual(['火', '水', '泳', '山'])
    const water = entries.find((entry) => entry.kanji === '水')
    expect(water?.cards.map((card) => card.id)).toEqual(['w2', 'w3'])
  })

  it('сортирует примеры в группе от коротких слов к длинным', () => {
    const cards = [
      makeCard({ id: 'long', template: 'word', front: '水曜日', createdAt: 1 }),
      makeCard({ id: 'short', template: 'word', front: '水', createdAt: 2 }),
      makeCard({ id: 'middle', template: 'word', front: '水泳', createdAt: 3 }),
    ]

    const entry = buildUnknownKanjiIndex(cards).entries[0]
    expect(entry.cards.map((card) => card.id)).toEqual(['short', 'middle', 'long'])
  })

  it('возвращает пустой индекс для пустой коллекции', () => {
    expect(buildUnknownKanjiIndex([])).toEqual({ entries: [], unknownByCard: new Map() })
  })
})
