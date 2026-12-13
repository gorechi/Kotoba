import { describe, expect, it } from 'vitest'
import type { AppData } from '../types'
import { DATA_VERSION } from './data-version'
import { migrateData } from './migrations'
import { normalizeData } from './normalize'
import { makeCard, makeData, makeDeck, makeSrs } from '../test/factories'

const BEFORE_REPAIR = Date.parse('2026-11-01T00:00:00Z')

function legacyData(patch: Partial<AppData> = {}): AppData {
  return {
    ...makeData(),
    version: 2,
    settings: { ...makeData().settings, cardTemplateMigration: 1 },
    ...patch,
  }
}

describe('migrateData', () => {
  it('поднимает версию схемы до текущей', () => {
    expect(migrateData(legacyData()).version).toBe(DATA_VERSION)
    expect(migrateData({ ...legacyData(), version: 1 }).version).toBe(DATA_VERSION)
    const current = { ...makeData(), version: DATA_VERSION }
    expect(migrateData(current)).toBe(current)
  })

  it('превращает пользовательскую кана-колоду и карточки в слова', () => {
    const systemDeck = makeDeck({
      id: 'hiragana',
      builtin: true,
      system: true,
      defaultTemplate: 'kana',
    })
    const userDeck = makeDeck({
      id: 'custom-kana',
      builtin: false,
      system: false,
      defaultTemplate: 'kana',
    })
    const userCard = makeCard({
      id: 'user-card',
      deckId: 'custom-kana',
      template: 'kana',
      front: 'ねこ',
      srs: makeSrs({ interval: 12, introduced: true }),
    })
    const systemCard = makeCard({
      id: 'system-card',
      deckId: 'hiragana',
      template: 'kana',
      front: 'あ',
    })

    const migrated = migrateData(
      legacyData({
        decks: [systemDeck, userDeck],
        cards: [userCard, systemCard],
        trash: [
          {
            id: 'trash-1',
            kind: 'card',
            deletedAt: 1,
            card: makeCard({
              id: 'trash-card',
              deckId: 'custom-kana',
              template: 'kana',
              front: 'いぬ',
            }),
          },
        ],
      }),
    )

    expect(migrated.decks.find((deck) => deck.id === 'custom-kana')?.defaultTemplate).toBe(
      'word',
    )
    expect(migrated.decks.find((deck) => deck.id === 'hiragana')?.defaultTemplate).toBe(
      'kana',
    )

    const card = migrated.cards.find((item) => item.id === 'user-card')
    expect(card?.template).toBe('word')
    expect(card?.kanaForm).toBe('ねこ')
    expect(card?.srs.interval).toBe(12)
    expect(card?.srs.introduced).toBe(true)

    expect(migrated.cards.find((item) => item.id === 'system-card')?.template).toBe(
      'kana',
    )

    const trash = migrated.trash[0]
    expect(trash.kind).toBe('card')
    if (trash.kind === 'card') {
      expect(trash.card.template).toBe('word')
      expect(trash.card.kanaForm).toBe('いぬ')
    }
  })

  it('возвращает ошибочно переименованные старые кана-колоды к слову с каной', () => {
    const oldDeck = makeDeck({
      id: 'old-kana',
      builtin: false,
      defaultTemplate: 'word',
      createdAt: BEFORE_REPAIR,
    })
    const oldCard = makeCard({
      id: 'old-card',
      deckId: 'old-kana',
      template: 'word',
      front: 'ねこ',
      createdAt: BEFORE_REPAIR,
    })

    const migrated = migrateData(
      legacyData({
        decks: [oldDeck],
        cards: [oldCard],
        settings: { ...makeData().settings, cardTemplateMigration: 0 },
      }),
    )

    expect(migrated.decks[0].defaultTemplate).toBe('word')
    const card = migrated.cards.find((item) => item.id === 'old-card')
    expect(card?.template).toBe('word')
    expect(card?.kanaForm).toBe('ねこ')
    expect(migrated.settings.cardTemplateMigration).toBe(1)
  })

  it('не трогает слова, созданные после исправления шаблонов', () => {
    const newDeck = makeDeck({
      id: 'new-word',
      builtin: false,
      defaultTemplate: 'word',
      createdAt: Date.parse('2026-12-10T00:00:00Z'),
    })
    const newCard = makeCard({
      id: 'new-card',
      deckId: 'new-word',
      template: 'word',
      front: 'ねこ',
      createdAt: Date.parse('2026-12-10T00:00:00Z'),
    })

    const migrated = migrateData(
      legacyData({
        decks: [newDeck],
        cards: [newCard],
        settings: { ...makeData().settings, cardTemplateMigration: 0 },
      }),
    )

    expect(migrated.cards.find((item) => item.id === 'new-card')?.kanaForm).toBeUndefined()
    expect(migrated.decks[0].defaultTemplate).toBe('word')
  })
})

describe('normalizeData: старые данные', () => {
  it('загружает кана-колоду версии 2 и сохраняет прогресс', () => {
    const raw = {
      version: 2,
      decks: [
        makeDeck({
          id: 'legacy-kana',
          builtin: false,
          defaultTemplate: 'kana',
        }),
      ],
      cards: [
        makeCard({
          id: 'legacy-card',
          deckId: 'legacy-kana',
          template: 'kana',
          front: 'ねこ',
          reading: 'neko',
          srs: { ...makeSrs({ interval: 30, introduced: true }), due: 123 },
        }),
      ],
      texts: [],
      stories: [],
      createdAt: 1,
    }

    const data = normalizeData(raw)
    expect(data.version).toBe(DATA_VERSION)
    const card = data.cards.find((item) => item.id === 'legacy-card')
    expect(card?.template).toBe('word')
    expect(card?.kanaForm).toBe('ねこ')
    expect(card?.reading).toBe('neko')
    expect(card?.srs.interval).toBe(30)
    expect(card?.srs.due).toBe(123)
    expect(data.decks.find((deck) => deck.id === 'legacy-kana')?.defaultTemplate).toBe(
      'word',
    )
  })
})
