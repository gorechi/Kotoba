import type { AppData, Card, Deck, TrashEntry } from '../types'
import { DATA_VERSION } from './data-version'

/**
 * Временная сборка шаблонов ошибочно записала `word` старым колодам каны.
 * Колоды и карточки, созданные до этого момента, нужно вернуть к кане,
 * чтобы следующая миграция добавила им кана-форму.
 */
const CARD_TEMPLATE_REPAIR_CUTOFF = Date.parse('2026-12-02T00:00:00+03:00')

export function systemDeckIds(decks: Deck[]): Set<string> {
  return new Set(decks.filter((deck) => deck.system).map((deck) => deck.id))
}

/** Возвращает ошибочно переименованные кана-колоды к кане до основной миграции. */
function repairLegacyTemplates(data: AppData): AppData {
  if (data.settings.cardTemplateMigration >= 1) return data

  const legacyDeckIds = new Set(
    data.decks
      .filter(
        (deck) =>
          !deck.builtin &&
          deck.defaultTemplate === 'word' &&
          deck.createdAt < CARD_TEMPLATE_REPAIR_CUTOFF,
      )
      .map((deck) => deck.id),
  )

  return {
    ...data,
    decks: data.decks.map((deck) =>
      legacyDeckIds.has(deck.id) ? { ...deck, defaultTemplate: 'kana' } : deck,
    ),
    cards: data.cards.map((card) =>
      card.template === 'word' && legacyDeckIds.has(card.deckId)
        ? { ...card, template: 'kana' }
        : card,
    ),
    trash: data.trash.map((entry) =>
      entry.kind === 'card' &&
      entry.card.template === 'word' &&
      legacyDeckIds.has(entry.card.deckId)
        ? { ...entry, card: { ...entry.card, template: 'kana' } }
        : entry,
    ),
    settings: { ...data.settings, cardTemplateMigration: 1 },
  }
}

/** Пользовательские кана-колоды становятся колодами слов. */
export function migrateKanaDecks(decks: Deck[]): Deck[] {
  return decks.map((deck) =>
    !deck.system && deck.defaultTemplate === 'kana'
      ? { ...deck, defaultTemplate: 'word' }
      : deck,
  )
}

/** Пользовательские кана-карточки становятся словами с кана-формой. */
export function migrateKanaCards(cards: Card[], systemDecks: Set<string>): Card[] {
  return cards.map((card) =>
    card.template === 'kana' && !systemDecks.has(card.deckId)
      ? {
          ...card,
          template: 'word',
          kanaForm: card.kanaForm || card.front,
        }
      : card,
  )
}

/** То же для карточек в корзине. */
function migrateKanaTrash(
  entries: TrashEntry[],
  systemDecks: Set<string>,
): TrashEntry[] {
  return entries.map((entry) =>
    entry.kind === 'card' &&
    entry.card.template === 'kana' &&
    !systemDecks.has(entry.card.deckId)
      ? {
          ...entry,
          card: {
            ...entry.card,
            template: 'word',
            kanaForm: entry.card.kanaForm || entry.card.front,
          },
        }
      : entry,
  )
}

function migrateKanaToWord(data: AppData): AppData {
  const systemDecks = systemDeckIds(data.decks)
  return {
    ...data,
    decks: migrateKanaDecks(data.decks),
    cards: migrateKanaCards(data.cards, systemDecks),
    trash: migrateKanaTrash(data.trash, systemDecks),
  }
}

type Migration = (data: AppData) => AppData

/**
 * Цепочка миграций по версии схемы. Шаг с версии N переводит данные
 * на версию N + 1. Нормализация типов остаётся в `normalize.ts`.
 */
const MIGRATIONS: Record<number, Migration> = {
  // Версия 1 — старый формат без части полей; его чинит normalizeData.
  1: (data) => data,
  2: (data) => migrateKanaToWord(repairLegacyTemplates(data)),
}

export function migrateData(data: AppData): AppData {
  let current = data
  while (current.version < DATA_VERSION) {
    const migration = MIGRATIONS[current.version]
    if (!migration) {
      throw new Error(`Нет миграции данных с версии ${current.version}`)
    }
    current = { ...migration(current), version: current.version + 1 }
  }
  return current
}
