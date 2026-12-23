import type { Card } from '../types'
import { isKanjiTemplate, isWordLikeTemplate } from './card-templates'
import { kanjiCharsIn } from './card-links'

export interface UnknownKanjiEntry {
  kanji: string
  /** Карточки слов, где встречается кандзи, от коротких к длинным. */
  cards: Card[]
  firstCreatedAt: number
}

export interface UnknownKanjiIndex {
  /** Кандзи из слов коллекции, для которых нет карточки кандзи. */
  entries: UnknownKanjiEntry[]
  /** Для каждой карточки с такими кандзи — список отсутствующих знаков. */
  unknownByCard: Map<string, string[]>
}

function wordSurface(card: Card): string {
  return card.kanjiForm || card.front
}

/**
 * Собирает вычисляемый список кандзи без карточек.
 * Ничего не хранит в данных: список всегда строится из текущей коллекции.
 */
export function buildUnknownKanjiIndex(cards: Card[]): UnknownKanjiIndex {
  const kanjiCards = new Set<string>()
  for (const card of cards) {
    if (!isKanjiTemplate(card.template)) continue
    const front = card.front.trim()
    if (front) kanjiCards.add(front)
  }

  const grouped = new Map<string, Card[]>()
  const unknownByCard = new Map<string, string[]>()

  for (const card of cards) {
    if (!isWordLikeTemplate(card.template)) continue
    const missing = kanjiCharsIn(wordSurface(card)).filter(
      (character) => !kanjiCards.has(character),
    )
    if (missing.length === 0) continue
    unknownByCard.set(card.id, missing)
    for (const character of missing) {
      const list = grouped.get(character)
      if (list) list.push(card)
      else grouped.set(character, [card])
    }
  }

  const entries: UnknownKanjiEntry[] = [...grouped.entries()].map(
    ([kanji, words]) => ({
      kanji,
      cards: [...words].sort(
        (a, b) =>
          wordSurface(a).length - wordSurface(b).length ||
          a.createdAt - b.createdAt ||
          a.order - b.order,
      ),
      firstCreatedAt: words.reduce(
        (min, card) => Math.min(min, card.createdAt),
        words[0]?.createdAt ?? 0,
      ),
    }),
  )

  entries.sort(
    (a, b) =>
      b.cards.length - a.cards.length ||
      a.firstCreatedAt - b.firstCreatedAt ||
      (a.kanji < b.kanji ? -1 : a.kanji > b.kanji ? 1 : 0),
  )

  return { entries, unknownByCard }
}
