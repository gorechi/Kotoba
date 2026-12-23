import type { Card, Deck } from '../types'

/**
 * Колода для кнопки «Продолжить»: только существующая и непустая.
 * Удалённая, пустая или неизвестная колода просто не даёт кнопки.
 */
export function resolveContinueDeck(
  cards: Card[],
  decks: Deck[],
  lastDeckId: string | undefined,
): Deck | undefined {
  if (!lastDeckId) return undefined
  const deck = decks.find((item) => item.id === lastDeckId)
  if (!deck) return undefined
  return cards.some((card) => card.deckId === deck.id) ? deck : undefined
}

/** Какой id колоды запомнить при запуске изучения; общий запуск не запоминается. */
export function deckToRemember(
  deckId: string,
  decks: Deck[],
): string | undefined {
  if (deckId === 'all') return undefined
  return decks.some((deck) => deck.id === deckId) ? deckId : undefined
}
