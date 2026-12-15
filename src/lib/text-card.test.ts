import { describe, expect, it } from 'vitest'
import { makeCard, makeDeck } from '../test/factories'
import {
  deckGroupsForCard,
  findTextCardDuplicates,
  firstDeckId,
  proposalFromHint,
} from './text-card'
import type { WordHint } from './analysis'

const reading = (kana: string, transcription: string) => ({
  kana,
  transcription,
})

describe('proposalFromHint', () => {
  it('строит глагол от базовой формы и сохраняет встреченную форму', () => {
    const hint: WordHint = {
      status: 'found',
      surface: '食べた',
      lemma: '食べる',
      formReading: reading('たべた', 'tabeta'),
      lemmaReading: reading('たべる', 'taberu'),
      kinds: ['verb'],
      likelyKind: 'verb',
      verbClass: 'ichidan',
      formLabelKey: 'verbForm.ta',
    }

    expect(
      proposalFromHint(hint, {
        context: '今日は食べた。',
        formLabel: 'Форма в тексте',
      }),
    ).toEqual({
      surface: '食べた',
      front: '食べる',
      template: 'verb',
      kanaForm: 'たべる',
      reading: 'taberu',
      note: '今日は食べた。\n\nФорма в тексте: 食べた',
    })
  })

  it('определяет прилагательное и на-прилагательное', () => {
    const adjective: WordHint = {
      status: 'found',
      surface: '静か',
      lemma: '静か',
      formReading: reading('しずか', 'shizuka'),
      kinds: ['naAdjective'],
      likelyKind: 'naAdjective',
      adjectiveClass: 'na',
    }

    expect(proposalFromHint(adjective, { context: '静かだ。' })).toMatchObject({
      front: '静か',
      template: 'adjective',
      kanaForm: 'しずか',
      reading: 'shizuka',
      note: '静かだ。',
    })
  })

  it('оставляет «Слово» для неоднозначной части речи', () => {
    const hint: WordHint = {
      status: 'found',
      surface: '勉強',
      lemma: '勉強',
      formReading: reading('べんきょう', 'benkyou'),
      kinds: ['noun', 'verb'],
      likelyKind: 'noun',
    }

    expect(proposalFromHint(hint)).toMatchObject({
      front: '勉強',
      template: 'word',
      kanaForm: 'べんきょう',
      reading: 'benkyou',
    })
  })

  it('заполняет одиночный кандзи чтениями он и кун', () => {
    const hint: WordHint = {
      status: 'kanji',
      surface: '食',
      on: [reading('しょく', 'shoku')],
      kun: [reading('たべる', 'taberu')],
    }

    const proposal = proposalFromHint(hint, { context: '食べた。' })
    expect(proposal).toMatchObject({
      surface: '食',
      front: '食',
      template: 'kanji',
      reading: '',
      note: '食べた。',
    })
    expect(proposal.readings?.map((item) => [item.kana, item.type])).toEqual([
      ['しょく', 'on'],
      ['たべる', 'kun'],
    ])
  })

  it('оставляет неизвестное слово ручным словом без чтения', () => {
    const proposal = proposalFromHint(
      { status: 'unknown', surface: 'ぬへへふ' },
      { context: 'ぬへへふ。' },
    )

    expect(proposal).toEqual({
      surface: 'ぬへへふ',
      front: 'ぬへへふ',
      template: 'word',
      reading: '',
      note: 'ぬへへふ。',
    })
  })
})

describe('findTextCardDuplicates', () => {
  const proposal = {
    surface: '食べた',
    front: '食べる',
    template: 'word' as const,
    kanaForm: 'たべる',
    reading: 'taberu',
    note: '',
  }

  it('находит карточку по лемме, кане или точному написанию', () => {
    const byLemma = makeCard({ id: 'lemma', front: '食べる' })
    const byKana = makeCard({ id: 'kana', front: 'たべる', kanaForm: 'たべる' })
    const bySurface = makeCard({ id: 'surface', front: '食べた' })
    const other = makeCard({ id: 'other', front: '飲む' })

    expect(
      findTextCardDuplicates(
        [byLemma, byKana, bySurface, other],
        proposal,
      ).map((card) => card.id),
    ).toEqual(['lemma', 'kana', 'surface'])
  })
})

describe('deckGroupsForCard', () => {
  const kanji = makeDeck({ id: 'kanji', defaultTemplate: 'kanji' })
  const verb = makeDeck({ id: 'verb', defaultTemplate: 'verb' })
  const adjective = makeDeck({ id: 'adjective', defaultTemplate: 'adjective' })
  const word = makeDeck({ id: 'word', defaultTemplate: 'word' })
  const protectedKana = makeDeck({
    id: 'protected',
    builtin: true,
    system: true,
    defaultTemplate: 'kana',
  })
  const decks = [word, adjective, verb, kanji, protectedKana]

  it('для одного кандзи оставляет только колоды кандзи', () => {
    expect(deckGroupsForCard('kanji', decks)).toEqual([
      {
        id: 'kanji',
        labelKey: 'texts.deckGroupKanji',
        decks: [kanji],
      },
    ])
  })

  it('для глагола ставит глаголы первыми, затем остальные кроме кандзи', () => {
    const groups = deckGroupsForCard('verb', decks)
    expect(groups.map((group) => group.id)).toEqual(['verb', 'other'])
    expect(groups[0].decks).toEqual([verb])
    expect(groups[1].decks).toEqual([word, adjective])
  })

  it('для прилагательного ставит прилагательные первыми, затем остальные кроме кандзи', () => {
    const groups = deckGroupsForCard('adjective', decks)
    expect(groups.map((group) => group.id)).toEqual(['adjective', 'other'])
    expect(groups[0].decks).toEqual([adjective])
    expect(groups[1].decks).toEqual([word, verb])
  })

  it('для остальных слов ставит слова, затем глаголы и прилагательные', () => {
    const groups = deckGroupsForCard('word', decks)
    expect(groups.map((group) => group.id)).toEqual(['word', 'other'])
    expect(groups[0].decks).toEqual([word])
    expect(groups[1].decks).toEqual([adjective, verb])
    expect(firstDeckId(groups)).toBe('word')
  })
})
