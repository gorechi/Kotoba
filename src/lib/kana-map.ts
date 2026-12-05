import type { Card } from '../types'

export type KanaStatus = 'new' | 'due' | 'learning' | 'learned'

/** До суток интервал считается шатким: «Снова» и «Трудно». */
const SHAKY_MAX_DAYS = 1

/** До трёх недель карточка ещё в процессе, а не выучена. */
const LEARNING_MAX_DAYS = 21

/** Статус ячейки на «Карте каны» по состоянию SRS. */
export function kanaCellStatus(card: Card | undefined, now = Date.now()): KanaStatus {
  if (!card || !card.srs.introduced) return 'new'
  if (card.srs.due <= now || card.srs.interval < SHAKY_MAX_DAYS) return 'due'
  if (card.srs.interval < LEARNING_MAX_DAYS) return 'learning'
  return 'learned'
}
