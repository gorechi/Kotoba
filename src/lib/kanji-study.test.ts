import { describe, expect, it } from 'vitest'
import { makeCard, makeSrs } from '../test/factories'
import { buildKanjiWordsQueue, studyableKanjiSet } from './kanji-study'

describe('buildKanjiWordsQueue', () => {
  it('собирает слова, глаголы и прилагательные с кандзи в порядке панели', () => {
    const cards = [
      makeCard({
        id: 'word-long',
        template: 'word',
        front: '調べる',
        kanjiForm: '調べる',
        createdAt: 2,
      }),
      makeCard({
        id: 'word-short',
        template: 'word',
        front: '口調',
        kanjiForm: '口調',
        createdAt: 5,
        srs: makeSrs({ introduced: true }),
      }),
      makeCard({
        id: 'verb',
        template: 'verb',
        front: '調べる',
        kanjiForm: '調べる',
        createdAt: 1,
      }),
      makeCard({
        id: 'adjective',
        template: 'adjective',
        front: '協調的',
        kanjiForm: '協調的',
        createdAt: 3,
      }),
      makeCard({ id: 'other', template: 'word', front: '水', createdAt: 0 }),
      makeCard({ id: 'kanji', template: 'kanji', front: '調', createdAt: 0 }),
    ]

    expect(buildKanjiWordsQueue(cards, '調')).toEqual([
      { cardId: 'word-short', isNew: false },
      { cardId: 'verb', isNew: true },
      { cardId: 'word-long', isNew: true },
      { cardId: 'adjective', isNew: true },
    ])
  })

  it('пропускает приостановленные карточки и неверный кандзи', () => {
    const cards = [
      makeCard({
        id: 'active',
        template: 'word',
        front: '調べる',
        kanjiForm: '調べる',
      }),
      makeCard({
        id: 'suspended',
        template: 'word',
        front: '口調',
        kanjiForm: '口調',
        suspended: true,
      }),
    ]

    expect(buildKanjiWordsQueue(cards, '調').map((item) => item.cardId)).toEqual([
      'active',
    ])
    expect(buildKanjiWordsQueue(cards, '調べる')).toEqual([])
    expect(buildKanjiWordsQueue(cards, '')).toEqual([])
  })

  it('собирает кандзи, для которых есть неприостановленные слова', () => {
    const cards = [
      makeCard({ id: 'word', template: 'word', front: '水曜', kanjiForm: '水曜' }),
      makeCard({
        id: 'verb',
        template: 'verb',
        front: '飲む',
        kanjiForm: '飲む',
      }),
      makeCard({
        id: 'suspended',
        template: 'word',
        front: '火曜',
        kanjiForm: '火曜',
        suspended: true,
      }),
      makeCard({ id: 'phrase', template: 'phrase', front: '水を飲む' }),
    ]

    expect([...studyableKanjiSet(cards)].sort()).toEqual(['水', '曜', '飲'].sort())
  })
})
