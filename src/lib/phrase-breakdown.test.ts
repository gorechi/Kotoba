import { describe, expect, it } from 'vitest'
import { makeCard } from '../test/factories'
import {
  analyzePhraseBreakdown,
  buildPhraseBreakdown,
} from './phrase-breakdown'

describe('analyzePhraseBreakdown', () => {
  it('показывает слова фразы, чтение и часть речи, но не частицы', async () => {
    const tokens = await analyzePhraseBreakdown('お疲れ様です')

    expect(tokens.map((token) => token.surface)).toEqual([
      'お疲れ様',
      'です',
    ])
    expect(tokens[0]).toMatchObject({
      lemma: 'お疲れ様',
      readingKana: 'おつかれさま',
      readingTranscription: 'otsukaresama',
      posKey: 'pos.interjection',
      canCreate: true,
    })
    expect(tokens[0].proposal).toMatchObject({
      surface: 'お疲れ様',
      front: 'お疲れ様',
      template: 'word',
      kanaForm: 'おつかれさま',
      reading: 'otsukaresama',
    })
    expect(tokens[1]).toMatchObject({
      surface: 'です',
      readingKana: 'です',
      readingTranscription: 'desu',
      posKey: 'pos.auxiliary',
      canCreate: false,
    })
    expect(tokens[1].proposal).toBeUndefined()
  })

  it('склеивает окончания и скрывает частицы', async () => {
    const tokens = await analyzePhraseBreakdown('コーヒーを飲みます')

    expect(tokens.map((token) => token.surface)).toEqual([
      'コーヒー',
      '飲みます',
    ])
    expect(tokens[1]).toMatchObject({
      lemma: '飲む',
      readingKana: 'のみます',
      readingTranscription: 'nomimasu',
      posKey: 'pos.verb',
      canCreate: true,
    })
    expect(tokens[1].proposal).toMatchObject({
      front: '飲む',
      template: 'verb',
      kanaForm: 'のむ',
      reading: 'nomu',
    })
  })

  it('склеивает существительное с する и окончаниями в один глагол', async () => {
    const tokens = await analyzePhraseBreakdown('勉強します')

    expect(tokens).toHaveLength(1)
    expect(tokens[0]).toMatchObject({
      surface: '勉強します',
      lemma: '勉強する',
      readingKana: 'べんきょうします',
      readingTranscription: 'benkyoushimasu',
      posKey: 'pos.verb',
      canCreate: true,
    })
    expect(tokens[0].proposal).toMatchObject({
      surface: '勉強します',
      front: '勉強する',
      template: 'verb',
      kanaForm: 'べんきょうする',
      reading: 'benkyousuru',
    })
  })

  it('не засоряет список частицами в длинной фразе', async () => {
    const tokens = await analyzePhraseBreakdown(
      'すみません、もう一度お願いできますか。',
    )

    expect(tokens.map((token) => token.surface)).toEqual([
      'すみません',
      'もう一度',
      'お願い',
      'できます',
    ])
    expect(tokens[3]).toMatchObject({
      lemma: 'できる',
      posKey: 'pos.verb',
    })
    expect(tokens[3].proposal).toMatchObject({
      front: 'できる',
      template: 'verb',
      kanaForm: 'できる',
    })
  })

  it('оставляет неизвестное слово кликабельным без части речи', async () => {
    const tokens = await analyzePhraseBreakdown('田中さん')

    expect(tokens).toHaveLength(1)
    expect(tokens[0]).toMatchObject({
      surface: '田中さん',
      lemma: '田中',
      readingKana: 'たなかさん',
      readingTranscription: 'tanakasan',
      posKey: null,
      canCreate: true,
    })
    expect(tokens[0].proposal).toMatchObject({
      front: '田中さん',
      template: 'word',
      kanaForm: 'たなかさん',
      reading: 'tanakasan',
    })
  })

  it('переводит чтение в кириллицу', async () => {
    const tokens = await analyzePhraseBreakdown('お疲れ様です', 'cyrillic')

    expect(tokens[0].readingTranscription).toBe('о-тсу-ка-рэ-са-ма')
    expect(tokens[1].readingTranscription).toBe('дэ-су')
  })

  it('кеширует разбор по тексту и транскрипции', async () => {
    const first = await analyzePhraseBreakdown('お疲れ様です')
    const second = await analyzePhraseBreakdown('お疲れ様です')

    expect(second).toBe(first)
  })
})

describe('buildPhraseBreakdown', () => {
  it('находит существующую карточку по лемме и предпочитает свою колоду', async () => {
    const cards = [
      makeCard({
        id: 'drink-old',
        deckId: 'deck-1',
        template: 'verb',
        front: '飲む',
        kanaForm: 'のむ',
        meaning: 'пить',
        createdAt: 1,
      }),
      makeCard({
        id: 'drink-preferred',
        deckId: 'deck-2',
        template: 'verb',
        front: '飲む',
        kanaForm: 'のむ',
        meaning: 'пить',
        createdAt: 2,
      }),
    ]
    const tokens = await buildPhraseBreakdown('コーヒーを飲みます', cards, {
      preferredDeckId: 'deck-2',
    })

    expect(tokens.find((token) => token.surface === '飲みます')?.card?.id).toBe(
      'drink-preferred',
    )
    expect(tokens.find((token) => token.surface === 'コーヒー')?.card).toBeNull()
  })

  it('находит карточку неизвестного слова по написанию', async () => {
    const cards = [
      makeCard({
        id: 'tanaka',
        deckId: 'deck-1',
        template: 'word',
        front: '田中さん',
        kanaForm: 'たなかさん',
        meaning: 'Танака',
      }),
    ]
    const [token] = await buildPhraseBreakdown('田中さん', cards)

    expect(token.card?.id).toBe('tanaka')
  })

  it('не привязывает слово разбора к карточке фразы с тем же текстом', async () => {
    const phrase = makeCard({
      id: 'phrase-please',
      template: 'phrase',
      front: 'お願いします',
      reading: 'onegaishimasu',
      meaning: 'пожалуйста',
    })
    const [token] = await buildPhraseBreakdown('お願いします', [phrase])

    expect(token.surface).toBe('お願いします')
    expect(token.card).toBeNull()
  })

  it('предпочитает карточку слова карточке фразы', async () => {
    const phrase = makeCard({
      id: 'phrase-please',
      template: 'phrase',
      front: 'お願いします',
    })
    const word = makeCard({
      id: 'word-please',
      template: 'word',
      front: 'お願いします',
      kanaForm: 'おねがいします',
      meaning: 'пожалуйста',
    })
    const [token] = await buildPhraseBreakdown('お願いします', [phrase, word])

    expect(token.card?.id).toBe('word-please')
  })

  it('исключает текущую карточку из поиска слова', async () => {
    const word = makeCard({
      id: 'word-please',
      template: 'word',
      front: 'お願いします',
      kanaForm: 'おねがいします',
    })
    const [token] = await buildPhraseBreakdown('お願いします', [word], {
      excludeCardId: 'word-please',
    })

    expect(token.card).toBeNull()
  })
})
