import type { Card, QueueItem } from '../types'
import { linkedWordsForKanji } from './card-links'

/**
 * Очередь сессии из слов с кандзи: все карточки слов, глаголов и прилагательных
 * в порядке правой панели карточки кандзи. Приостановленные карточки не берём.
 */
export function buildKanjiWordsQueue(cards: Card[], kanji: string): QueueItem[] {
  return linkedWordsForKanji(cards, kanji)
    .filter((card) => !card.suspended)
    .map((card) => ({ cardId: card.id, isNew: !card.srs.introduced }))
}
