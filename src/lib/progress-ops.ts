import type {
  AppData,
  DayStat,
  Rating,
  RatingUndo,
  StudyMode,
} from '../types'
import { applyRating, freshSrs } from './srs'
import { dayKey } from './utils'

export interface RateCardInput {
  cardId: string
  rating: Rating
  elapsedMs: number
  mode: StudyMode
  input?: { correct: boolean }
  now: number
}

export interface RateCardResult {
  data: AppData
  snapshot: RatingUndo
}

/** Применяет оценку карточки и возвращает данные вместе со снимком для отмены. */
export function rateCardData(
  current: AppData,
  input: RateCardInput,
): RateCardResult | null {
  const { cardId, rating, elapsedMs, mode, input: inputStat, now } = input
  const card = current.cards.find((item) => item.id === cardId)
  if (!card) return null

  const historyKey = dayKey(now, current.settings.dayStartHour)
  const previousDay = current.history[historyKey]
  // Автопауза срабатывает ровно на той оценке, после которой достигнут порог.
  const threshold = current.settings.leechThreshold
  const predicted = applyRating(card.srs, rating, now, current.settings.srs)
  const autoPaused =
    rating === 'again' &&
    threshold > 0 &&
    predicted.lapses >= threshold &&
    !card.suspended
  const snapshot: RatingUndo = {
    cardId,
    srs: { ...card.srs },
    suspended: Boolean(card.suspended),
    autoPaused,
    historyKey,
    day: previousDay ? { ...previousDay } : null,
  }

  const wasNew = !card.srs.introduced
  const nextSrs = applyRating(card.srs, rating, now, current.settings.srs)
  if (rating === 'again') nextSrs.lastMistakeAt = now
  const cards = current.cards.slice()
  const index = cards.findIndex((item) => item.id === cardId)
  cards[index] = {
    ...card,
    srs: nextSrs,
    suspended: autoPaused && !card.suspended ? true : card.suspended,
  }

  const elapsed = Math.min(Math.max(0, elapsedMs), 120_000)
  const day: DayStat = previousDay
    ? { ...previousDay }
    : { reviews: 0, correct: 0, newCards: 0, ms: 0 }
  if (previousDay?.writing) day.writing = { ...previousDay.writing }
  if (previousDay?.input) day.input = { ...previousDay.input }
  if (previousDay?.newByDeck) day.newByDeck = { ...previousDay.newByDeck }
  if (previousDay?.reviewByDeck) {
    day.reviewByDeck = { ...previousDay.reviewByDeck }
  }

  day.reviews += 1
  if (rating !== 'again') day.correct += 1
  if (wasNew) day.newCards += 1
  day.ms += elapsed

  const reviewByDeck = day.reviewByDeck ?? {}
  reviewByDeck[card.deckId] = (reviewByDeck[card.deckId] ?? 0) + 1
  day.reviewByDeck = reviewByDeck

  if (wasNew) {
    const newByDeck = day.newByDeck ?? {}
    newByDeck[card.deckId] = (newByDeck[card.deckId] ?? 0) + 1
    day.newByDeck = newByDeck
  }

  if (mode === 'writing') {
    const writing = day.writing ?? { reviews: 0, correct: 0, newCards: 0, ms: 0 }
    writing.reviews += 1
    if (rating !== 'again') writing.correct += 1
    if (wasNew) writing.newCards += 1
    writing.ms += elapsed
    day.writing = writing
  }

  if (inputStat) {
    const input = day.input ?? { reviews: 0, correct: 0, newCards: 0, ms: 0 }
    input.reviews += 1
    if (inputStat.correct) input.correct += 1
    if (wasNew) input.newCards += 1
    input.ms += elapsed
    day.input = input
  }

  return {
    data: {
      ...current,
      cards,
      history: { ...current.history, [historyKey]: day },
    },
    snapshot,
  }
}

/** Откатывает карточку и статистику дня к снимку оценки, сохраняя счётчик работы. */
export function undoRatingData(
  current: AppData,
  snapshot: RatingUndo,
): AppData {
  const index = current.cards.findIndex((item) => item.id === snapshot.cardId)
  const cards = current.cards.slice()
  if (index >= 0) {
    cards[index] = {
      ...cards[index],
      srs: { ...snapshot.srs },
      suspended: snapshot.suspended,
    }
  }

  const history = { ...current.history }
  const currentDay = history[snapshot.historyKey]
  // Оценка работу с карточками не меняет, поэтому счётчик действий,
  // накопленный после неё, не должен откатываться вместе с оценкой.
  const work = Math.max(snapshot.day?.work ?? 0, currentDay?.work ?? 0)
  if (snapshot.day) {
    history[snapshot.historyKey] = { ...snapshot.day, work }
  } else if (work > 0) {
    history[snapshot.historyKey] = {
      reviews: 0,
      correct: 0,
      newCards: 0,
      ms: 0,
      work,
    }
  } else {
    delete history[snapshot.historyKey]
  }

  return { ...current, cards, history }
}

/** Сбрасывает прогресс всех карточек и историю занятий. */
export function resetAllProgress(current: AppData): AppData {
  return {
    ...current,
    cards: current.cards.map((card) => ({
      ...card,
      srs: freshSrs(),
    })),
    history: {},
  }
}

/** Сбрасывает прогресс карточек одной колоды. */
export function resetDeckProgress(
  current: AppData,
  deckId: string,
): AppData {
  return {
    ...current,
    cards: current.cards.map((card) =>
      card.deckId === deckId ? { ...card, srs: freshSrs() } : card,
    ),
  }
}

/** Сбрасывает прогресс выбранных карточек. */
export function resetCardsProgress(
  current: AppData,
  ids: Iterable<string>,
): AppData {
  const idSet = ids instanceof Set ? (ids as Set<string>) : new Set(ids)
  if (idSet.size === 0) return current
  return {
    ...current,
    cards: current.cards.map((card) =>
      idSet.has(card.id) ? { ...card, srs: freshSrs() } : card,
    ),
  }
}
