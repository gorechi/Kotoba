import type { Card, QueueItem } from '../types'
import { isWordLikeTemplate } from './card-templates'
import { kanjiCharsIn, linkedWordsForKanji } from './card-links'

/**
 * Очередь сессии из слов с кандзи: все карточки слов, глаголов и прилагательных
 * в порядке правой панели карточки кандзи. Приостановленные карточки не берём.
 */
export function buildKanjiWordsQueue(cards: Card[], kanji: string): QueueItem[] {
  return linkedWordsForKanji(cards, kanji)
    .filter((card) => !card.suspended)
    .map((card) => ({ cardId: card.id, isNew: !card.srs.introduced }))
}

/** Кандзи, для которых в коллекции есть хотя бы одно неприостановленное слово. */
export function studyableKanjiSet(cards: Card[]): Set<string> {
  const result = new Set<string>()
  for (const card of cards) {
    if (card.suspended || !isWordLikeTemplate(card.template)) continue
    for (const kanji of kanjiCharsIn(card.kanjiForm || card.front)) {
      result.add(kanji)
    }
  }
  return result
}
