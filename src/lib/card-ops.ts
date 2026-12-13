import type { AppData, Card, Deck } from '../types'
import { isProtectedDeck } from './content'

/** Карточка защищённой колоды: её нельзя менять, удалять и переносить. */
export function isProtectedCard(_card: Card, deck: Deck | undefined): boolean {
  return deck ? isProtectedDeck(deck) : false
}

export function canEditCard(_card: Card, deck: Deck | undefined): boolean {
  return Boolean(deck && !isProtectedCard(_card, deck))
}

export interface MoveCardsResult {
  data: AppData
  /** Сколько карточек действительно переехало. */
  moved: number
}

/**
 * Переносит карточки в другую колоду.
 * Защищённая целевая колода и защищённые карточки отменяют перенос целиком.
 */
export function moveCards(
  current: AppData,
  ids: Iterable<string>,
  targetDeckId: string,
): MoveCardsResult {
  const target = current.decks.find((deck) => deck.id === targetDeckId)
  if (!target || isProtectedDeck(target)) {
    return { data: current, moved: 0 }
  }

  const idSet = new Set(ids)
  if (idSet.size === 0) return { data: current, moved: 0 }

  const deckMap = new Map(current.decks.map((deck) => [deck.id, deck] as const))
  const hasProtected = current.cards.some(
    (card) =>
      idSet.has(card.id) &&
      isProtectedCard(card, deckMap.get(card.deckId)),
  )
  if (hasProtected) return { data: current, moved: 0 }

  const moving = current.cards.filter(
    (card) => idSet.has(card.id) && card.deckId !== targetDeckId,
  )
  if (moving.length === 0) return { data: current, moved: 0 }

  let nextOrder =
    current.cards
      .filter((card) => card.deckId === targetDeckId)
      .reduce((max, card) => Math.max(max, card.order), 0) + 1
  const moved = new Map<string, Card>()
  for (const card of moving) {
    moved.set(card.id, { ...card, deckId: targetDeckId, order: nextOrder })
    nextOrder += 1
  }

  return {
    data: {
      ...current,
      cards: current.cards.map((card) => moved.get(card.id) ?? card),
    },
    moved: moving.length,
  }
}
