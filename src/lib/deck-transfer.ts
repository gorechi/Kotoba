/**
 * Перенос одной колоды между установками Kotoba.
 * Формат переносит все поля современной модели, но не SRS-прогресс:
 * карточки при импорте начинают изучение с нуля.
 */
import type { AppData, Card, Deck } from '../types'
import { isProtectedDeck } from './content'
import { findDuplicateMatches, type DuplicateMatch } from './duplicates'
import { normalizeImported } from './normalize'
import { freshSrs } from './srs'
import { uid } from './utils'

interface DeckTransferFile {
  format: 'kotoba-deck'
  version: 1
  deck: Deck
  cards: Omit<Card, 'srs'>[]
}

export interface ParsedDeckTransfer {
  deck: Deck
  cards: Card[]
  /** Сколько карточек из файла не прошло нормализацию. */
  invalidCards?: number
}

function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Собирает файл переноса из колоды и выбранных карточек. */
export function createDeckTransfer(
  deck: Deck,
  cards: Card[],
  nameOverride?: string,
): DeckTransferFile {
  const name = (nameOverride ?? deck.name).trim() || deck.name
  return {
    format: 'kotoba-deck',
    version: 1,
    deck: { ...deck, name, builtin: false },
    cards: cards.map((card) => {
      const { srs: _srs, ...content } = card
      return content
    }),
  }
}

/**
 * Читает формат отдельной колоды. Для удобства принимает и полную
 * резервную копию с одной колодой.
 */
export function parseDeckTransfer(raw: unknown): ParsedDeckTransfer | null {
  if (!isObj(raw)) return null

  let deck: unknown
  let cards: unknown
  if (raw.format === 'kotoba-deck') {
    deck = raw.deck
    cards = raw.cards
  } else if (Array.isArray(raw.decks) && Array.isArray(raw.cards) && raw.decks.length === 1) {
    deck = raw.decks[0]
    cards = raw.cards
  } else {
    return null
  }
  if (!isObj(deck) || !Array.isArray(cards)) return null

  const rawCards = cards.length
  const normalized = normalizeImported({
    version: 2,
    decks: [deck],
    cards,
  })
  if (normalized.decks.length !== 1) return null
  const target = normalized.decks[0]
  const parsedCards = normalized.cards.filter((card) => card.deckId === target.id)
  return {
    deck: { ...target, builtin: false },
    cards: parsedCards,
    invalidCards: Math.max(0, rawCards - parsedCards.length),
  }
}

function uniqueDeckName(names: string[], base: string): string {
  const root = base.trim() || 'Imported deck'
  const used = new Set(names)
  if (!used.has(root)) return root
  let index = 2
  while (used.has(`${root} (${index})`)) index += 1
  return `${root} (${index})`
}

/** Ищет дубли карточек из файла среди существующих карточек коллекции. */
export async function findDeckTransferDuplicates(
  existingCards: Card[],
  cards: Card[],
): Promise<Array<DuplicateMatch | null>> {
  const result: Array<DuplicateMatch | null> = []
  for (const card of cards) {
    const matches = await findDuplicateMatches(existingCards, card.front, {
      kanaForm: card.kanaForm,
      kanjiForm: card.kanjiForm,
      meaning: card.meaning,
      template: card.template,
    })
    result.push(matches[0] ?? null)
  }
  return result
}

export type DeckTransferDuplicateAction = 'skip' | 'update' | 'add'

export interface DeckTransferImportOptions {
  target?: { kind: 'new' } | { kind: 'existing'; deckId: string }
  /** ID карточек из файла, выбранных для импорта; не задано — все. */
  selectedCardIds?: string[]
  duplicateAction?: DeckTransferDuplicateAction
  /** Найденные дубли: ID карточки из файла → существующая карточка. */
  duplicates?: ReadonlyMap<string, Card>
  existingNames?: string[]
}

export interface DeckTransferImportResult {
  data: AppData
  deckId: string
  deckName: string
  added: number
  updated: number
  skipped: number
}

/** Обновляет существующую карточку содержимым импортируемой, сохраняя прогресс. */
function updateCardFromTransfer(existing: Card, imported: Card): Card {
  return {
    ...imported,
    id: existing.id,
    deckId: existing.deckId,
    order: existing.order,
    srs: existing.srs,
    createdAt: existing.createdAt,
    suspended: existing.suspended,
  }
}

/** Применяет импорт колоды в новую или существующую колоду. */
export function applyDeckTransferImport(
  current: AppData,
  parsed: ParsedDeckTransfer,
  options: DeckTransferImportOptions = {},
): DeckTransferImportResult {
  const now = Date.now()
  const target = options.target ?? { kind: 'new' }
  let newDeck: Deck | null = null
  let targetDeckId = ''
  let targetDeckName = ''
  let order = 1

  if (target.kind === 'existing') {
    const targetDeck = current.decks.find((deck) => deck.id === target.deckId)
    if (!targetDeck) throw new Error('Deck not found')
    if (isProtectedDeck(targetDeck)) throw new Error('Protected deck')
    targetDeckId = targetDeck.id
    targetDeckName = targetDeck.name || parsed.deck.name
    order =
      Math.max(
        0,
        ...current.cards
          .filter((card) => card.deckId === targetDeckId)
          .map((card) => card.order),
      ) + 1
  } else {
    targetDeckId = uid('deck')
    const existingNames =
      options.existingNames ?? current.decks.map((deck) => deck.name)
    newDeck = {
      ...parsed.deck,
      id: targetDeckId,
      name: uniqueDeckName(existingNames, parsed.deck.name),
      builtin: false,
      createdAt: now,
    }
    targetDeckName = newDeck.name
  }

  const selectedIds = options.selectedCardIds
    ? new Set(options.selectedCardIds)
    : null
  const selectedCards = parsed.cards.filter(
    (card) => !selectedIds || selectedIds.has(card.id),
  )
  const applyDuplicates = target.kind === 'existing'
  const action = options.duplicateAction ?? 'skip'
  const updates = new Map<string, Card>()
  const addedCards: Card[] = []
  let updated = 0
  let skipped = 0

  selectedCards.forEach((card, index) => {
    const duplicate = applyDuplicates
      ? options.duplicates?.get(card.id)
      : undefined
    if (duplicate) {
      if (action === 'skip') {
        skipped += 1
        return
      }
      if (action === 'update') {
        const duplicateDeck = current.decks.find(
          (deck) => deck.id === duplicate.deckId,
        )
        if (duplicateDeck && isProtectedDeck(duplicateDeck)) {
          skipped += 1
          return
        }
        updates.set(duplicate.id, updateCardFromTransfer(duplicate, card))
        updated += 1
        return
      }
    }
    addedCards.push({
      ...card,
      id: uid('card'),
      deckId: targetDeckId,
      order: order++,
      createdAt: now + index,
      srs: freshSrs(),
    })
  })

  const decks = newDeck ? [...current.decks, newDeck] : current.decks
  const cards = updates.size
    ? current.cards.map((card) => updates.get(card.id) ?? card)
    : current.cards.slice()
  cards.push(...addedCards)

  return {
    data: { ...current, decks, cards },
    deckId: targetDeckId,
    deckName: targetDeckName,
    added: addedCards.length,
    updated,
    skipped,
  }
}

/** Импортирует колоду из файла как новую. ID и прогресс сбрасываются. */
export function importDeckTransfer(
  current: AppData,
  parsed: ParsedDeckTransfer,
  existingNames = current.decks.map((deck) => deck.name),
): { data: AppData; deckId: string } {
  const result = applyDeckTransferImport(current, parsed, { existingNames })
  return { data: result.data, deckId: result.deckId }
}
