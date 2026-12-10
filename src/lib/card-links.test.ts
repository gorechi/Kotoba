import { describe, expect, it } from 'vitest'
import {
  kanjiCardsForWord,
  kanjiCharsIn,
  linkedWordsForKanji,
} from './card-links'
import { makeCard } from '../test/factories'

describe('kanjiCharsIn', () => {
  it('возвращает кандзи в порядке появления без повторов', () => {
    expect(kanjiCharsIn('日本語と日本')).toEqual(['日', '本', '語'])
  })

  it('пропускает кану и латиницу', () => {
    expect(kanjiCharsIn('ひらがなと water')).toEqual([])
  })

  it('не считает знаки пунктуации кандзи', () => {
    expect(kanjiCharsIn('水、火。')).toEqual(['水', '火'])
  })
})

describe('kanjiCardsForWord', () => {
  it('находит карточку для каждого кандзи', () => {
    const water = makeCard({ id: 'kanji-water', template: 'kanji', front: '水' })
    const fire = makeCard({ id: 'kanji-fire', template: 'kanji', front: '火' })

    expect(kanjiCardsForWord([water, fire], '水火')).toEqual([
      { kanji: '水', card: water },
      { kanji: '火', card: fire },
    ])
  })

  it('оставляет null, если карточки кандзи нет', () => {
    expect(kanjiCardsForWord([], '水')).toEqual([{ kanji: '水', card: null }])
  })

  it('игнорирует карточки других шаблонов', () => {
    const word = makeCard({ id: 'word-water', template: 'word', front: '水' })
    expect(kanjiCardsForWord([word], '水')).toEqual([
      { kanji: '水', card: null },
    ])
  })

  it('предпочитает карточку из текущей колоды', () => {
    const own = makeCard({
      id: 'own',
      deckId: 'deck-1',
      template: 'kanji',
      front: '水',
      createdAt: 10,
    })
    const early = makeCard({
      id: 'early',
      deckId: 'deck-2',
      template: 'kanji',
      front: '水',
      createdAt: 1,
    })

    expect(kanjiCardsForWord([early, own], '水', 'deck-1')[0]?.card?.id).toBe(
      'own',
    )
  })

  it('без совпадения по колоде берёт самую раннюю карточку', () => {
    const early = makeCard({
      id: 'early',
      deckId: 'deck-2',
      template: 'kanji',
      front: '水',
      createdAt: 1,
    })
    const late = makeCard({
      id: 'late',
      deckId: 'deck-3',
      template: 'kanji',
      front: '水',
      createdAt: 5,
    })

    expect(
      kanjiCardsForWord([late, early], '水', 'deck-missing')[0]?.card?.id,
    ).toBe('early')
  })
})

describe('linkedWordsForKanji', () => {
  it('собирает слова, глаголы и прилагательные с кандзи', () => {
    const word = makeCard({ id: 'word', template: 'word', front: '水曜', createdAt: 2 })
    const verb = makeCard({ id: 'verb', template: 'verb', front: '水浴びる', createdAt: 1 })
    const adjective = makeCard({
      id: 'adjective',
      template: 'adjective',
      front: '水っぽい',
      createdAt: 3,
    })
    const other = makeCard({ id: 'other', template: 'word', front: '火' })

    expect(
      linkedWordsForKanji([word, verb, adjective, other], '水').map(
        (card) => card.id,
      ),
    ).toEqual(['word', 'verb', 'adjective'])
  })
})
