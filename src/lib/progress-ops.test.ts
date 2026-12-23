import { describe, expect, it } from 'vitest'
import { applyRating, freshSrs } from './srs'
import {
  rateCardData,
  resetAllProgress,
  resetCardsProgress,
  resetDeckProgress,
  undoRatingData,
} from './progress-ops'
import type { AppData, RatingUndo } from '../types'
import {
  makeCard,
  makeData,
  makeDayStat,
  makeDeck,
  makeSettings,
  makeSrs,
} from '../test/factories'

const NOW = new Date(2026, 11, 23, 12, 0, 0).getTime()

function makeTrainingData(): AppData {
  return makeData({
    decks: [
      makeDeck({ id: 'deck-1' }),
      makeDeck({ id: 'deck-2' }),
    ],
    cards: [
      makeCard({ id: 'card-1', deckId: 'deck-1', front: '水' }),
      makeCard({
        id: 'card-2',
        deckId: 'deck-2',
        front: '火',
        srs: makeSrs({ introduced: true, interval: 5, reps: 3 }),
      }),
    ],
    settings: makeSettings({ dayStartHour: 0, leechThreshold: 0 }),
    history: {},
  })
}

describe('rateCardData', () => {
  it('обновляет SRS, историю и возвращает снимок для отмены', () => {
    const data = makeTrainingData()
    const card = data.cards[0]
    const expectedSrs = applyRating(card.srs, 'good', NOW, data.settings.srs)

    const result = rateCardData(data, {
      cardId: 'card-1',
      rating: 'good',
      elapsedMs: 1500,
      mode: 'reading',
      now: NOW,
    })

    expect(result).not.toBeNull()
    const next = result!.data
    expect(next.cards[0].srs).toEqual(expectedSrs)
    expect(next.cards[1]).toEqual(data.cards[1])
    expect(data.cards[0].srs).toEqual(card.srs)
    const dayKey = Object.keys(next.history)[0]
    expect(dayKey).toBe('2026-12-23')
    expect(next.history[dayKey]).toMatchObject({
      reviews: 1,
      correct: 1,
      newCards: 1,
      ms: 1500,
      reviewByDeck: { 'deck-1': 1 },
      newByDeck: { 'deck-1': 1 },
    })
    expect(result!.snapshot).toMatchObject({
      cardId: 'card-1',
      srs: card.srs,
      suspended: false,
      autoPaused: false,
      historyKey: dayKey,
      day: null,
    })
  })

  it('учитывает письмо, ввод ответа и ограничивает время', () => {
    const data = makeTrainingData()
    const result = rateCardData(data, {
      cardId: 'card-2',
      rating: 'again',
      elapsedMs: 999_999,
      mode: 'writing',
      input: { correct: false },
      now: NOW,
    })

    const day = result!.data.history['2026-12-23']
    expect(day.ms).toBe(120_000)
    expect(day.correct).toBe(0)
    expect(day.newCards).toBe(0)
    expect(day.writing).toMatchObject({
      reviews: 1,
      correct: 0,
      newCards: 0,
      ms: 120_000,
    })
    expect(day.input).toMatchObject({
      reviews: 1,
      correct: 0,
      newCards: 0,
      ms: 120_000,
    })
  })

  it('ставит автопаузу при достижении порога ошибок', () => {
    const data = makeTrainingData()
    const withThreshold = {
      ...data,
      settings: { ...data.settings, leechThreshold: 1 },
    }
    const card = withThreshold.cards[0]

    const result = rateCardData(withThreshold, {
      cardId: card.id,
      rating: 'again',
      elapsedMs: 100,
      mode: 'reading',
      now: NOW,
    })

    expect(result!.snapshot.autoPaused).toBe(true)
    expect(result!.data.cards[0].suspended).toBe(true)
    expect(result!.data.cards[0].srs.lastMistakeAt).toBe(NOW)
    expect(card.suspended).not.toBe(true)
  })

  it('возвращает null, если карточки нет', () => {
    expect(
      rateCardData(makeTrainingData(), {
        cardId: 'missing',
        rating: 'good',
        elapsedMs: 0,
        mode: 'reading',
        now: NOW,
      }),
    ).toBeNull()
  })
})

describe('undoRatingData', () => {
  it('возвращает SRS и день, сохраняя накопленный счётчик работы', () => {
    const base = makeTrainingData()
    const srs = makeSrs({ introduced: true, interval: 10, reps: 4 })
    const snapshot: RatingUndo = {
      cardId: 'card-1',
      srs,
      suspended: false,
      autoPaused: false,
      historyKey: '2026-12-23',
      day: makeDayStat({ reviews: 2, correct: 1, newCards: 1, work: 2 }),
    }
    const current = makeData({
      ...base,
      cards: base.cards.map((card) =>
        card.id === 'card-1'
          ? { ...card, srs: makeSrs({ introduced: true, interval: 3 }) }
          : card,
      ),
      history: {
        '2026-12-23': makeDayStat({ reviews: 3, correct: 2, work: 5 }),
      },
    })

    const restored = undoRatingData(current, snapshot)

    expect(restored.cards[0].srs).toEqual(srs)
    expect(restored.history['2026-12-23']).toMatchObject({
      reviews: 2,
      correct: 1,
      work: 5,
    })
  })

  it('удаляет пустой день, если работа не накапливалась', () => {
    const data = makeData({
      cards: [makeCard({ id: 'card-1', srs: makeSrs({ introduced: true }) })],
      history: { '2026-12-23': makeDayStat({ reviews: 1 }) },
    })
    const restored = undoRatingData(data, {
      cardId: 'card-1',
      srs: freshSrs(),
      suspended: false,
      autoPaused: false,
      historyKey: '2026-12-23',
      day: null,
    })

    expect(restored.cards[0].srs).toEqual(freshSrs())
    expect(restored.history['2026-12-23']).toBeUndefined()
  })
})

describe('reset progress helpers', () => {
  it('сбрасывает прогресс всех карточек и историю', () => {
    const data = makeData({
      cards: [
        makeCard({ id: 'a', srs: makeSrs({ introduced: true, interval: 20 }) }),
        makeCard({ id: 'b', srs: makeSrs({ introduced: true, interval: 4 }) }),
      ],
      history: { '2026-12-23': makeDayStat({ reviews: 4 }) },
    })

    const next = resetAllProgress(data)

    expect(next.cards.every((card) => card.srs.interval === 0)).toBe(true)
    expect(next.cards.every((card) => !card.srs.introduced)).toBe(true)
    expect(next.history).toEqual({})
    expect(next.cards[0].front).toBe(data.cards[0].front)
  })

  it('сбрасывает только карточки выбранной колоды', () => {
    const data = makeTrainingData()
    const next = resetDeckProgress(data, 'deck-1')

    expect(next.cards[0].srs).toEqual(freshSrs())
    expect(next.cards[1].srs).toEqual(data.cards[1].srs)
  })

  it('сбрасывает только выбранные карточки и не трогает данные при пустом выборе', () => {
    const data = makeTrainingData()
    const next = resetCardsProgress(data, ['card-1'])

    expect(next.cards[0].srs).toEqual(freshSrs())
    expect(next.cards[1].srs).toEqual(data.cards[1].srs)
    expect(resetCardsProgress(data, [])).toBe(data)
  })
})
