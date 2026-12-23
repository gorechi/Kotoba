import { describe, expect, it } from 'vitest'
import { makeCard, makeDeck, makeSavedSession } from '../test/factories'
import { normalizeData } from './normalize'
import { resolveSavedSession } from './session-restore'

const deck = makeDeck({ id: 'deck-1', name: 'Слова' })
const card1 = makeCard({ id: 'card-1', deckId: 'deck-1', suspended: false })
const card2 = makeCard({ id: 'card-2', deckId: 'deck-1', suspended: false })
const card3 = makeCard({ id: 'card-3', deckId: 'deck-1', suspended: false })
const items = [card1, card2, card3].map((card) => ({ cardId: card.id, isNew: false }))

describe('resolveSavedSession', () => {
  it('возвращает полный снимок незавершённой сессии', () => {
    const raw = makeSavedSession({
      deckId: 'deck-1',
      items,
      pos: 1,
      mode: 'writing',
      title: 'Слова',
      stats: {
        reviews: 4,
        correct: 3,
        newCards: 2,
        startedAt: 1000,
        inputAttempts: 2,
        inputCorrect: 1,
      },
      mistakes: [{ cardId: 'card-1', count: 2 }],
      chunk: { pool: items, size: 1, offset: 2 },
      savedAt: 2000,
    })

    expect(resolveSavedSession(raw, [card1, card2, card3], [deck])).toEqual(raw)
  })

  it('убирает удалённые и приостановленные карточки и сдвигает позицию', () => {
    const raw = makeSavedSession({ items, pos: 2, savedAt: 2000 })
    const cards = [{ ...card1, suspended: true }, card2, card3]

    const resolved = resolveSavedSession(raw, cards, [deck])
    expect(resolved?.items.map((item) => item.cardId)).toEqual(['card-2', 'card-3'])
    expect(resolved?.pos).toBe(1)
  })

  it('не даёт продолжить сессию без оставшихся или актуальных карточек', () => {
    expect(resolveSavedSession(makeSavedSession(), [], [deck])).toBeUndefined()
    expect(
      resolveSavedSession(
        makeSavedSession({ items, pos: 2 }),
        [card1, card2],
        [deck],
      ),
    ).toBeUndefined()
    expect(
      resolveSavedSession(
        makeSavedSession({ items: items.slice(0, 2), pos: 1 }),
        [card1, { ...card2, suspended: true }],
        [deck],
      ),
    ).toBeUndefined()
  })

  it('скрывает обычную сессию удалённой колоды, но сохраняет свою подборку', () => {
    const raw = makeSavedSession({ deckId: 'missing', items, pos: 0 })
    expect(resolveSavedSession(raw, [card1, card2, card3], [deck])).toBeUndefined()

    const custom = resolveSavedSession(
      {
        ...raw,
        title: 'Ошибки',
        custom: { deckId: 'all', status: 'mistakes', kind: 'all', limit: 0 },
      },
      [card1, card2, card3],
      [deck],
    )
    expect(custom?.title).toBe('Ошибки')
    expect(custom?.custom).toMatchObject({ status: 'mistakes' })
  })

  it('нормализует статистику и не принимает битые поля', () => {
    const raw = makeSavedSession({
      pos: 0,
      stats: {
        reviews: -2,
        correct: 1.6,
        newCards: Number.NaN,
        startedAt: 0,
        inputAttempts: 4,
        inputCorrect: 9,
      },
      mistakes: [{ cardId: 'card-1', count: 2 }, { cardId: 'missing', count: 5 }],
      savedAt: 1500,
    })
    const resolved = resolveSavedSession(raw, [card1], [deck])
    expect(resolved?.stats).toEqual({
      reviews: 0,
      correct: 2,
      newCards: 0,
      startedAt: 1500,
      inputAttempts: 4,
      inputCorrect: 9,
    })
    expect(resolved?.mistakes).toEqual([{ cardId: 'card-1', count: 2 }])

    expect(
      resolveSavedSession({ ...raw, savedAt: 0 }, [card1], [deck]),
    ).toBeUndefined()
    expect(
      resolveSavedSession({ ...raw, pos: 5 }, [card1], [deck]),
    ).toBeUndefined()
    expect(resolveSavedSession(null, [card1], [deck])).toBeUndefined()
  })

  it('сохраняет метку сессии слов с кандзи только для одного кандзи', () => {
    const raw = makeSavedSession({
      deckId: 'all',
      title: 'Слова с 水',
      relatedKanji: '水',
    })
    expect(
      resolveSavedSession(raw, [card1], [] )?.relatedKanji,
    ).toBe('水')
    expect(
      resolveSavedSession(
        { ...raw, relatedKanji: '水曜' },
        [card1],
        [],
      )?.relatedKanji,
    ).toBeUndefined()
  })

  it('сохраняет план следующей порции и сдвигает его после чистки', () => {
    const raw = makeSavedSession({
      items,
      pos: 0,
      chunk: { pool: items, size: 1, offset: 2 },
    })
    const resolved = resolveSavedSession(raw, [card2, card3], [deck])
    expect(resolved?.chunk).toEqual({
      pool: [
        { cardId: 'card-2', isNew: false },
        { cardId: 'card-3', isNew: false },
      ],
      size: 1,
      offset: 1,
    })
  })
})

describe('normalizeData: активная сессия', () => {
  it('сохраняет валидную сессию и отбрасывает невалидную', () => {
    const raw = makeSavedSession({
      deckId: 'deck-1',
      items: [{ cardId: 'card-1', isNew: false }],
      pos: 0,
      savedAt: 2000,
    })
    const data = normalizeData({
      decks: [deck],
      cards: [card1],
      activeSession: raw,
    })
    expect(data.activeSession?.deckId).toBe('deck-1')
    expect(data.activeSession?.pos).toBe(0)

    const cleaned = normalizeData({
      decks: [deck],
      cards: [card1],
      activeSession: { ...raw, pos: 99 },
    })
    expect(cleaned.activeSession).toBeUndefined()
  })
})
