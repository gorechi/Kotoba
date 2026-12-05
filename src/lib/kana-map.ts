import type { Card } from '../types'

export type KanaStatus = 'new' | 'due' | 'learning' | 'learned'

/** Статус ячейки на «Карте каны»: последняя оценка, а для старых карточек — интервал. */
export function kanaCellStatus(card: Card | undefined, now = Date.now()): KanaStatus {
  if (!card || !card.srs.introduced) return 'new'
  if (card.srs.due <= now) return 'due'

  const lastRating = card.srs.lastRating
  if (lastRating === 'again' || lastRating === 'hard') return 'due'
  if (lastRating === 'good') return 'learning'
  if (lastRating === 'easy') return 'learned'

  // Старые данные без последней оценки: выводим статус из интервала.
  if (card.srs.interval < 1) return 'due'
  if (card.srs.interval < 3) return 'learning'
  return 'learned'
}
