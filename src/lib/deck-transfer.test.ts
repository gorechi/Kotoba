import { describe, expect, it } from 'vitest'
import {
  applyDeckTransferImport,
  createDeckTransfer,
  importDeckTransfer,
  parseDeckTransfer,
} from './deck-transfer'
import { makeCard, makeData, makeDeck, makeSrs } from '../test/factories'

describe('createDeckTransfer', () => {
  it('собирает файл колоды без прогресса и сбрасывает признак встроенной', () => {
    const file = createDeckTransfer(
      makeDeck({ id: 'deck-1', name: 'Еда', builtin: true }),
      [makeCard({ id: 'card-1', deckId: 'deck-1', srs: makeSrs({ interval: 10 }) })],
    )

    expect(file.format).toBe('kotoba-deck')
    expect(file.version).toBe(1)
    expect(file.deck.builtin).toBe(false)
    expect(file.deck.name).toBe('Еда')
    expect(file.cards).toHaveLength(1)
    expect('srs' in file.cards[0]).toBe(false)
  })

  it('позволяет переименовать колоду при экспорте', () => {
    const file = createDeckTransfer(makeDeck({ name: 'Старое' }), [], 'Новое')
    expect(file.deck.name).toBe('Новое')
  })
})

describe('parseDeckTransfer', () => {
  it('читает формат отдельной колоды', () => {
    const parsed = parseDeckTransfer({
      format: 'kotoba-deck',
      version: 1,
      deck: makeDeck({ id: 'deck-1', name: 'Еда' }),
      cards: [makeCard({ id: 'card-1', deckId: 'deck-1' })],
    })

    expect(parsed?.deck.id).toBe('deck-1')
    expect(parsed?.deck.builtin).toBe(false)
    expect(parsed?.cards.map((card) => card.id)).toEqual(['card-1'])
  })

  it('принимает полную копию с одной колодой', () => {
    const parsed = parseDeckTransfer({
      version: 2,
      decks: [makeDeck({ id: 'deck-1' })],
      cards: [makeCard({ id: 'card-1', deckId: 'deck-1' })],
    })
    expect(parsed?.deck.id).toBe('deck-1')
  })

  it('отклоняет копию с несколькими колодами и мусор', () => {
    expect(
      parseDeckTransfer({
        decks: [makeDeck({ id: 'a' }), makeDeck({ id: 'b' })],
        cards: [],
      }),
    ).toBeNull()
    expect(parseDeckTransfer(null)).toBeNull()
    expect(parseDeckTransfer({})).toBeNull()
  })
})

describe('importDeckTransfer', () => {
  it('добавляет колоду с новыми идентификаторами и свежим прогрессом', () => {
    const current = makeData({ decks: [makeDeck({ id: 'existing' })], cards: [] })
    const parsed = {
      deck: makeDeck({ id: 'deck-1', name: 'Еда' }),
      cards: [
        makeCard({ id: 'card-1', deckId: 'deck-1', order: 50, srs: makeSrs({ interval: 99 }) }),
        makeCard({ id: 'card-2', deckId: 'deck-1', order: 60 }),
      ],
    }

    const result = importDeckTransfer(current, parsed)

    expect(result.data.decks).toHaveLength(2)
    const imported = result.data.decks.find((deck) => deck.id === result.deckId)
    expect(imported?.name).toBe('Еда')
    expect(imported?.builtin).toBe(false)

    const importedCards = result.data.cards.filter((card) => card.deckId === result.deckId)
    expect(importedCards).toHaveLength(2)
    expect(importedCards.map((card) => card.order)).toEqual([1, 2])
    expect(importedCards.every((card) => card.srs.interval === 0)).toBe(true)
    expect(importedCards.some((card) => card.id === 'card-1')).toBe(false)
  })

  it('добавляет суффикс к совпадающему названию', () => {
    const current = makeData({ decks: [makeDeck({ name: 'Еда' })] })
    const result = importDeckTransfer(current, { deck: makeDeck({ name: 'Еда' }), cards: [] })
    const imported = result.data.decks.find((deck) => deck.id === result.deckId)
    expect(imported?.name).toBe('Еда (2)')
  })
})

describe('applyDeckTransferImport', () => {
  it('добавляет выбранные карточки в существующую колоду, сохраняя её настройки', () => {
    const target = makeDeck({
      id: 'target',
      name: 'Моя колода',
      defaultTemplate: 'word',
      settings: {
        newPerDay: 3,
        reviewLimit: null,
        sessionSize: null,
        sessionOrder: null,
        order: 'order',
        allowNew: true,
        studyMode: 'global',
      },
    })
    const existing = makeCard({
      id: 'old',
      deckId: 'target',
      order: 7,
      front: '古い',
      meaning: 'старый',
    })
    const current = makeData({
      decks: [target],
      cards: [existing],
    })
    const parsed = {
      deck: makeDeck({ id: 'source', name: 'Источник', defaultTemplate: 'phrase' }),
      cards: [
        makeCard({ id: 'a', deckId: 'source', template: 'word', front: '水', meaning: 'вода' }),
        makeCard({ id: 'b', deckId: 'source', template: 'verb', front: '書く', meaning: 'писать' }),
        makeCard({ id: 'c', deckId: 'source', template: 'word', front: '火', meaning: 'огонь' }),
      ],
    }
    const result = applyDeckTransferImport(current, parsed, {
      target: { kind: 'existing', deckId: 'target' },
      selectedCardIds: ['a', 'c'],
    })

    expect(result.added).toBe(2)
    expect(result.updated).toBe(0)
    expect(result.skipped).toBe(0)
    expect(result.deckId).toBe('target')
    const importedDeck = result.data.decks.find((deck) => deck.id === 'target')
    expect(importedDeck).toEqual(target)
    const added = result.data.cards.filter((card) => card.deckId === 'target')
    expect(added.map((card) => card.front)).toEqual(['古い', '水', '火'])
    expect(added.map((card) => card.order)).toEqual([7, 8, 9])
    expect(added.slice(1).every((card) => card.srs.interval === 0)).toBe(true)
  })

  it('пропускает, обновляет или добавляет дубли по выбранному действию', () => {
    const existing = makeCard({
      id: 'water',
      deckId: 'target',
      order: 3,
      template: 'word',
      front: '水',
      reading: 'mizu',
      meaning: 'старая вода',
      srs: makeSrs({ interval: 42, reps: 5 }),
    })
    const current = makeData({
      decks: [makeDeck({ id: 'target', name: 'Цель', defaultTemplate: 'word' })],
      cards: [existing],
    })
    const parsed = {
      deck: makeDeck({ id: 'source', name: 'Источник', defaultTemplate: 'word' }),
      cards: [
        makeCard({ id: 'incoming-water', deckId: 'source', template: 'word', front: '水', reading: 'mizu', meaning: 'новая вода' }),
        makeCard({ id: 'incoming-fire', deckId: 'source', template: 'word', front: '火', meaning: 'огонь' }),
      ],
    }
    const duplicates = new Map([['incoming-water', existing]])

    const skip = applyDeckTransferImport(current, parsed, {
      target: { kind: 'existing', deckId: 'target' },
      duplicateAction: 'skip',
      duplicates,
    })
    expect(skip.skipped).toBe(1)
    expect(skip.added).toBe(1)
    expect(skip.updated).toBe(0)
    expect(skip.data.cards.find((card) => card.id === 'water')?.meaning).toBe(
      'старая вода',
    )

    const update = applyDeckTransferImport(current, parsed, {
      target: { kind: 'existing', deckId: 'target' },
      duplicateAction: 'update',
      selectedCardIds: ['incoming-water'],
      duplicates,
    })
    expect(update.updated).toBe(1)
    expect(update.added).toBe(0)
    const updated = update.data.cards.find((card) => card.id === 'water')
    expect(updated).toMatchObject({
      id: 'water',
      deckId: 'target',
      order: 3,
      meaning: 'новая вода',
    })
    expect(updated?.srs).toEqual(existing.srs)
    expect(updated?.createdAt).toBe(existing.createdAt)
    expect(update.data.cards).toHaveLength(1)

    const add = applyDeckTransferImport(current, parsed, {
      target: { kind: 'existing', deckId: 'target' },
      duplicateAction: 'add',
      selectedCardIds: ['incoming-water'],
      duplicates,
    })
    expect(add.added).toBe(1)
    expect(add.data.cards).toHaveLength(2)
    expect(add.data.cards[1].id).not.toBe('water')
    expect(add.data.cards[0].srs).toEqual(existing.srs)
  })

  it('не даёт выбрать защищённую колоду целью импорта', () => {
    const current = makeData({
      decks: [
        makeDeck({ id: 'system', name: 'Система', system: true }),
        makeDeck({ id: 'words', name: 'Слова' }),
      ],
      cards: [],
    })
    const parsed = {
      deck: makeDeck({ name: 'Новая' }),
      cards: [makeCard({ id: 'a', deckId: 'source', front: '水' })],
    }
    expect(() =>
      applyDeckTransferImport(current, parsed, {
        target: { kind: 'existing', deckId: 'system' },
      }),
    ).toThrow()
  })

  it('считает повреждённые карточки при разборе файла', () => {
    const parsed = parseDeckTransfer({
      format: 'kotoba-deck',
      version: 1,
      deck: makeDeck({ id: 'source', name: 'Файл' }),
      cards: [
        makeCard({ id: 'valid', deckId: 'source', front: '水', meaning: 'вода' }),
        { id: 'broken' },
      ],
    })
    expect(parsed?.cards).toHaveLength(1)
    expect(parsed?.invalidCards).toBe(1)
  })
})
