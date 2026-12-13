import type { Card } from '../types'
import { isSingleKanji } from './card-text'
import { isKanjiTemplate, isWordLikeTemplate } from './card-templates'

/** Кандзи в порядке появления, без повторов. */
const KANJI_CHAR = /\p{Script=Han}/gu

export function kanjiCharsIn(text: string): string[] {
  const chars: string[] = []
  for (const match of text.matchAll(KANJI_CHAR)) {
    if (!chars.includes(match[0])) chars.push(match[0])
  }
  return chars
}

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
        isWordLikeTemplate(card.template) &&
        (card.kanjiForm || card.front).includes(value),
    )
    .sort(
      (a, b) =>
        (a.kanjiForm || a.front).length - (b.kanjiForm || b.front).length ||
        a.createdAt - b.createdAt,
    )
}

export interface WordKanjiLink {
  kanji: string
  /** Карточка иероглифа или `null`, если её ещё нет. */
  card: Card | null
}

/**
 * Кандзи из слова и карточки для них.
 *
 * На один иероглиф показываем одну карточку: сначала из той же колоды,
 * иначе самую раннюю. Дубли не размножаем по панели.
 */
export function kanjiCardsForWord(
  cards: Card[],
  word: string,
  preferredDeckId?: string,
): WordKanjiLink[] {
  const kanji = kanjiCharsIn(word)
  if (kanji.length === 0) return []

  const byKanji = new Map<string, Card[]>()
  for (const card of cards) {
    if (!isKanjiTemplate(card.template)) continue
    const front = card.front.trim()
    const list = byKanji.get(front)
    if (list) list.push(card)
    else byKanji.set(front, [card])
  }

  return kanji.map((char) => {
    const matches = byKanji.get(char) ?? []
    const preferred = preferredDeckId
      ? matches.find((card) => card.deckId === preferredDeckId)
      : undefined
    const card =
      preferred ??
      [...matches].sort((a, b) => a.createdAt - b.createdAt)[0] ??
      null
    return { kanji: char, card }
  })
}
