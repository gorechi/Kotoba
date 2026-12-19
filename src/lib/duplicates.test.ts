import { describe, expect, it } from 'vitest'
import {
  duplicateOutcome,
  findDuplicateCards,
  findDuplicateMatches,
} from './duplicates'
import { makeCard } from '../test/factories'
import type { WordBaseIdentity, WordIdentity } from './analysis'

const identity = (
  patch: Partial<WordIdentity> & Pick<WordIdentity, 'lemma' | 'entryId' | 'kinds'>,
): WordIdentity => ({
  variantIds: [patch.entryId],
  exact: true,
  reading: patch.lemma,
  ...patch,
})

function identityApi(entries: Record<string, WordIdentity>) {
  return {
    lookupWordIdentity: async (value: string) => entries[value] ?? null,
    lookupWordBase: async (value: string): Promise<WordBaseIdentity | null> =>
      entries[value] ?? null,
    readingForWordBase: async (base: WordBaseIdentity) =>
      (base as WordIdentity).reading ?? '',
  }
}

const noDictionary = identityApi({})

describe('findDuplicateCards', () => {
  it('находит совпадения по написанию среди всех карточек', async () => {
    const cards = [
      makeCard({ id: 'one', deckId: 'a', front: 'てんぷら' }),
      makeCard({ id: 'two', deckId: 'b', front: ' てんぷら ' }),
      makeCard({ id: 'three', deckId: 'a', front: 'すし' }),
    ]

    expect(
      (await findDuplicateCards(cards, 'てんぷら', {}, noDictionary)).map(
        (card) => card.id,
      ),
    ).toEqual(['one', 'two'])
  })

  it('не находит ничего для нового написания', async () => {
    const cards = [makeCard({ front: 'すし' })]
    expect(await findDuplicateCards(cards, 'てんぷら', {}, noDictionary)).toEqual(
      [],
    )
  })

  it('игнорирует пустое значение', async () => {
    const cards = [makeCard({ front: 'すし' })]
    expect(await findDuplicateCards(cards, '   ', {}, noDictionary)).toEqual([])
  })

  it('находит совпадение по кана-форме', async () => {
    const cards = [
      makeCard({ id: 'kana', front: 'びょうき', kanaForm: 'びょうき' }),
      makeCard({ id: 'other', front: 'すし' }),
    ]

    expect(
      (
        await findDuplicateCards(
          cards,
          '病気',
          {
            kanaForm: 'びょうき',
            kanjiForm: '病気',
          },
          noDictionary,
        )
      ).map((card) => card.id),
    ).toEqual(['kana'])
  })

  it('считает дубликатом форму того же глагола', async () => {
    const api = identityApi({
      食べる: identity({
        lemma: '食べる',
        entryId: 1,
        kinds: ['verb'],
        reading: 'たべる',
      }),
      食べた: identity({
        lemma: '食べる',
        entryId: 1,
        kinds: ['verb'],
        reading: 'たべる',
        exact: false,
      }),
    })
    const cards = [
      makeCard({ id: 'base', front: '食べる', template: 'verb' }),
      makeCard({ id: 'other', front: '飲む', template: 'verb' }),
    ]

    expect(
      (
        await findDuplicateCards(cards, '食べた', { template: 'verb' }, api)
      ).map((card) => card.id),
    ).toEqual(['base'])
  })

  it('считает дубликатом вежливую форму того же глагола', async () => {
    const api = identityApi({
      行く: identity({
        lemma: '行く',
        entryId: 2,
        kinds: ['verb'],
        reading: 'いく',
      }),
      行きます: identity({
        lemma: '行く',
        entryId: 2,
        kinds: ['verb'],
        reading: 'いく',
        exact: false,
      }),
    })
    const cards = [makeCard({ id: 'go', front: '行く', template: 'verb' })]

    expect(
      (
        await findDuplicateCards(cards, '行きます', { template: 'verb' }, api)
      ).map((card) => card.id),
    ).toEqual(['go'])
  })

  it('не склеивает омонимы с разными значениями', async () => {
    const hashi = identity({
      lemma: 'はし',
      entryId: 10,
      variantIds: [10, 11, 12],
      kinds: ['noun'],
      reading: 'はし',
    })
    const api = identityApi({ はし: hashi })
    const cards = [
      makeCard({ id: 'bridge', front: 'はし', meaning: 'мост' }),
      makeCard({ id: 'chopsticks', front: 'はし', meaning: 'палочки' }),
    ]

    expect(
      (
        await findDuplicateCards(
          cards,
          'はし',
          { meaning: 'палочки', template: 'word' },
          api,
        )
      ).map((card) => card.id),
    ).toEqual(['chopsticks'])
  })

  it('не считает дубликатом другой омоним с той же каной', async () => {
    const api = identityApi({
      橋: identity({
        lemma: '橋',
        entryId: 10,
        kinds: ['noun'],
        reading: 'はし',
      }),
      箸: identity({
        lemma: '箸',
        entryId: 11,
        kinds: ['noun'],
        reading: 'はし',
      }),
    })
    const cards = [
      makeCard({
        id: 'bridge',
        front: '橋',
        kanaForm: 'はし',
        kanjiForm: '橋',
        meaning: 'мост',
      }),
    ]

    expect(
      await findDuplicateCards(
        cards,
        '箸',
        {
          kanaForm: 'はし',
          kanjiForm: '箸',
          meaning: 'палочки',
          template: 'word',
        },
        api,
      ),
    ).toEqual([])
  })

  it('сопоставляет кана-написание с омонимом при том же значении', async () => {
    const api = identityApi({
      はし: identity({
        lemma: 'はし',
        entryId: 10,
        variantIds: [10, 11, 12],
        kinds: ['noun'],
        reading: 'はし',
      }),
      箸: identity({
        lemma: '箸',
        entryId: 11,
        kinds: ['noun'],
        reading: 'はし',
      }),
    })
    const cards = [
      makeCard({
        id: 'chopsticks',
        front: '箸',
        kanaForm: 'はし',
        kanjiForm: '箸',
        meaning: 'палочки',
      }),
    ]

    expect(
      (
        await findDuplicateCards(
          cards,
          'はし',
          { meaning: 'палочки', template: 'word' },
          api,
        )
      ).map((card) => card.id),
    ).toEqual(['chopsticks'])
  })

  it('сравнивает чтение и часть речи', async () => {
    const api = identityApi({
      行く: identity({
        lemma: '行く',
        entryId: 2,
        kinds: ['verb'],
        reading: 'いく',
      }),
      行きます: identity({
        lemma: '行く',
        entryId: 2,
        kinds: ['verb'],
        reading: 'いく',
        exact: false,
      }),
      別: identity({
        lemma: '別',
        entryId: 3,
        kinds: ['noun'],
        reading: 'べつ',
      }),
    })
    const cards = [
      makeCard({
        id: 'yuku',
        front: '行く',
        kanaForm: 'ゆく',
        template: 'verb',
      }),
      makeCard({ id: 'noun', front: '別', template: 'word' }),
    ]

    expect(
      await findDuplicateCards(
        cards,
        '行きます',
        { template: 'verb' },
        api,
      ),
    ).toEqual([])
  })

  it('сравнивает неизвестные слова по точной форме', async () => {
    const cards = [
      makeCard({ id: 'unknown', front: 'ぬへへふ', template: 'word' }),
    ]

    expect(
      (
        await findDuplicateCards(
          cards,
          'ぬへへふ',
          { template: 'word' },
          noDictionary,
        )
      ).map((card) => card.id),
    ).toEqual(['unknown'])
  })
})

describe('findDuplicateMatches', () => {
  it('возвращает причину совпадения: точная форма или лемма', async () => {
    const api = identityApi({
      食べる: identity({
        lemma: '食べる',
        entryId: 1,
        kinds: ['verb'],
        reading: 'たべる',
      }),
      食べた: identity({
        lemma: '食べる',
        entryId: 1,
        kinds: ['verb'],
        reading: 'たべる',
        exact: false,
      }),
    })
    const cards = [
      makeCard({ id: 'exact', front: 'てんぷら' }),
      makeCard({ id: 'eat', front: '食べる', template: 'verb' }),
    ]

    expect(
      await findDuplicateMatches(cards, 'てんぷら', {}, noDictionary),
    ).toMatchObject([{ card: { id: 'exact' }, reason: 'exact' }])
    expect(
      await findDuplicateMatches(cards, '食べた', { template: 'verb' }, api),
    ).toMatchObject([{ card: { id: 'eat' }, reason: 'lemma' }])
  })
})

describe('duplicateOutcome', () => {
  const duplicate = makeCard({ front: 'てんぷら' })

  it('создаёт карточку, если дубликатов нет', () => {
    expect(duplicateOutcome([], 'ask')).toBe('create')
  })

  it('создаёт карточку при настройке «игнорировать»', () => {
    expect(duplicateOutcome([duplicate], 'ignore')).toBe('create')
  })

  it('спрашивает и запрещает по настройке', () => {
    expect(duplicateOutcome([duplicate], 'ask')).toBe('ask')
    expect(duplicateOutcome([duplicate], 'deny')).toBe('deny')
  })
})
