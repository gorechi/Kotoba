import type { Card } from '../types'
import { isSingleKanji } from './card-text'

/**
 * Карточки-слова, в которых встречается иероглиф.
 * Связи не хранятся: список всегда собирается по текущей коллекции.
 */
export function linkedWordsForKanji(cards: Card[], kanji: string): Card[] {
  const value = kanji.trim()
  if (!isSingleKanji(value)) return []

  return cards
    .filter(
      (card) =>
        (card.template === 'word' ||
          card.template === 'verb' ||
          card.template === 'adjective') &&
        card.front.includes(value),
    )
    .sort(
      (a, b) =>
        a.front.length - b.front.length || a.createdAt - b.createdAt,
    )
}
