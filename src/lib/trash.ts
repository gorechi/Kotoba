import type { AppData, TrashEntry } from '../types'
import { isProtectedDeck } from './content'
import { isProtectedCard } from './card-ops'

/** Сколько дней корзина хранится по умолчанию. */
export const DEFAULT_TRASH_RETENTION_DAYS = 10
/** Больше десяти дней в настройках выбрать нельзя. */
export const MAX_TRASH_RETENTION_DAYS = 10

/**
 * Оставляет только свежие записи и убирает повторы.
 * `retentionDays = 0` — не удалять автоматически ничего.
 * Записи идут от новых к старым, поэтому при повторе сохраняется свежая.
 */
export function pruneTrash(
  entries: TrashEntry[],
  now = Date.now(),
  retentionDays = DEFAULT_TRASH_RETENTION_DAYS,
): TrashEntry[] {
  const cutoff =
    retentionDays > 0 ? now - retentionDays * 24 * 60 * 60 * 1000 : Number.NEGATIVE_INFINITY
  const seen = new Set<string>()
  const result: TrashEntry[] = []
  for (const entry of entries) {
    if (!entry || entry.deletedAt < cutoff) continue
    const key = `${entry.kind}:${entry.id}`
    if (seen.has(key)) continue
    seen.add(key)
    result.push(entry)
  }
  return result
}

/** Переносит карточки в корзину и убирает их из колод. */
export function trashCards(current: AppData, ids: Iterable<string>): AppData {
  const idSet = new Set(ids)
  if (idSet.size === 0) return current

  const deckMap = new Map(
    current.decks.map((deck) => [deck.id, deck] as const),
  )
  const requested = current.cards.filter((card) => idSet.has(card.id))
  if (
    requested.some((card) => isProtectedCard(card, deckMap.get(card.deckId)))
  ) {
    return current
  }

  const removed = requested
  if (removed.length === 0) return current

  const now = Date.now()
  const kept = current.trash.filter(
    (entry) => !(entry.kind === 'card' && idSet.has(entry.id)),
  )
  const entries: TrashEntry[] = removed.map((card) => ({
    id: card.id,
    kind: 'card',
    deletedAt: now,
    card,
  }))

  return {
    ...current,
    cards: current.cards.filter((card) => !idSet.has(card.id)),
    trash: pruneTrash([...entries, ...kept], now, current.settings.trashRetentionDays),
  }
}

/** Переносит текст в корзину. */
export function trashText(current: AppData, textId: string): AppData {
  return trashTexts(current, [textId])
}

/** Переносит тексты в корзину. */
function trashTexts(current: AppData, ids: Iterable<string>): AppData {
  const idSet = new Set(ids)
  if (idSet.size === 0) return current

  const removed = current.texts.filter((text) => idSet.has(text.id))
  if (removed.length === 0) return current

  const now = Date.now()
  const kept = current.trash.filter(
    (entry) => !(entry.kind === 'text' && idSet.has(entry.id)),
  )
  const entries: TrashEntry[] = removed.map((text) => ({
    id: text.id,
    kind: 'text',
    deletedAt: now,
    text,
  }))

  return {
    ...current,
    texts: current.texts.filter((text) => !idSet.has(text.id)),
    trash: pruneTrash([...entries, ...kept], now, current.settings.trashRetentionDays),
  }
}

/**
 * Удаляет колоду, а все её карточки переносит в корзину по одной.
 * Сама колода в корзину не попадает: карточки можно восстанавливать частично.
 */
export function trashDeck(current: AppData, deckId: string): AppData {
  const deck = current.decks.find((item) => item.id === deckId)
  if (!deck || isProtectedDeck(deck)) return current

  const now = Date.now()
  const ownCards = current.cards.filter((card) => card.deckId === deckId)
  const ownIds = new Set(ownCards.map((card) => card.id))

  // Уже удалённые карточки этой колоды остаются в корзине как есть.
  const kept = current.trash.filter(
    (entry) => !(entry.kind === 'card' && ownIds.has(entry.id)),
  )
  const entries: TrashEntry[] = ownCards.map((card) => ({
    id: card.id,
    kind: 'card',
    deletedAt: now,
    card,
  }))

  return {
    ...current,
    decks: current.decks.filter((item) => item.id !== deckId),
    cards: current.cards.filter((card) => card.deckId !== deckId),
    trash: pruneTrash([...entries, ...kept], now, current.settings.trashRetentionDays),
  }
}

type RestoreResult = {
  data: AppData
  restored: boolean
  /** Причина отказа: колода, в которую возвращалась карточка, удалена. */
  reason?: 'deck-missing'
}

/**
 * Возвращает карточку из корзины.
 * По умолчанию — в исходную колоду. Если её уже нет, нужна колода-получатель.
 */
export function restoreTrashEntry(
  current: AppData,
  entryId: string,
  targetDeckId?: string,
): RestoreResult {
  const entry = current.trash.find((item) => item.id === entryId)
  if (!entry) return { data: current, restored: false }

  if (entry.kind === 'text') {
    const trash = current.trash.filter(
      (item) => !(item.kind === 'text' && item.id === entry.id),
    )
    const exists = current.texts.some((text) => text.id === entry.text.id)
    const text = entry.text.storyId &&
      !current.stories.some((story) => story.id === entry.text.storyId)
      ? { ...entry.text, storyId: undefined }
      : entry.text
    return {
      data: {
        ...current,
        texts: exists ? current.texts : [...current.texts, text],
        trash,
      },
      restored: true,
    }
  }

  const deckId = current.decks.some((deck) => deck.id === entry.card.deckId)
    ? entry.card.deckId
    : targetDeckId
  if (!deckId || !current.decks.some((deck) => deck.id === deckId)) {
    return { data: current, restored: false, reason: 'deck-missing' }
  }

  const trash = current.trash.filter(
    (item) => !(item.kind === 'card' && item.id === entryId),
  )
  const cardExists = current.cards.some((card) => card.id === entry.card.id)
  const card = deckId === entry.card.deckId ? entry.card : { ...entry.card, deckId }

  return {
    data: {
      ...current,
      cards: cardExists ? current.cards : [...current.cards, card],
      trash,
    },
    restored: true,
  }
}

/** Удаляет одну запись корзины навсегда. */
export function removeTrashEntry(
  current: AppData,
  entryId: string,
  kind?: TrashEntry['kind'],
): AppData {
  return {
    ...current,
    trash: current.trash.filter(
      (entry) =>
        entry.id !== entryId || (kind !== undefined && entry.kind !== kind),
    ),
  }
}

/** Очищает корзину целиком. */
export function emptyTrash(current: AppData): AppData {
  if (current.trash.length === 0) return current
  return { ...current, trash: [] }
}
