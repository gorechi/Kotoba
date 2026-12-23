import { isSingleKanji } from './card-text'
import type {
  Card,
  CustomStudyKind,
  CustomStudyOptions,
  CustomStudyOrder,
  CustomStudyStatus,
  Deck,
  KanaScriptFilter,
  QueueItem,
  SavedSession,
  SessionChunk,
  SessionMistake,
  SessionStats,
  StudyMode,
} from '../types'

const STUDY_MODES: StudyMode[] = ['reading', 'writing']
const CUSTOM_STUDY_STATUSES: CustomStudyStatus[] = [
  'all',
  'overdue',
  'new',
  'mistakes',
  'problems',
]
const CUSTOM_STUDY_KINDS: CustomStudyKind[] = [
  'all',
  'kana',
  'kanji',
  'word',
  'verb',
  'adjective',
  'phrase',
]

function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function nonNegativeInt(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.round(value))
    : fallback
}

export function freshSessionStats(startedAt = Date.now()): SessionStats {
  return {
    reviews: 0,
    correct: 0,
    newCards: 0,
    startedAt,
    inputAttempts: 0,
    inputCorrect: 0,
  }
}

function normalizeQueueItem(raw: unknown): QueueItem | null {
  if (!isObj(raw)) return null
  const cardId = str(raw.cardId)
  if (!cardId) return null
  return { cardId, isNew: raw.isNew === true }
}

function normalizeStats(raw: unknown, savedAt: number): SessionStats {
  if (!isObj(raw)) return freshSessionStats(savedAt)
  const startedAt =
    typeof raw.startedAt === 'number' && Number.isFinite(raw.startedAt) && raw.startedAt > 0
      ? raw.startedAt
      : savedAt
  return {
    reviews: nonNegativeInt(raw.reviews),
    correct: nonNegativeInt(raw.correct),
    newCards: nonNegativeInt(raw.newCards),
    startedAt,
    inputAttempts: nonNegativeInt(raw.inputAttempts),
    inputCorrect: nonNegativeInt(raw.inputCorrect),
  }
}

function normalizeMistakes(raw: unknown, cardMap: Map<string, Card>): SessionMistake[] {
  if (!Array.isArray(raw)) return []
  const byCard = new Map<string, number>()
  for (const item of raw) {
    if (!isObj(item)) continue
    const cardId = str(item.cardId)
    const count = nonNegativeInt(item.count)
    if (!cardId || count <= 0 || !cardMap.has(cardId)) continue
    byCard.set(cardId, (byCard.get(cardId) ?? 0) + count)
  }
  return [...byCard.entries()].map(([cardId, count]) => ({ cardId, count }))
}

function normalizeCustomOptions(raw: unknown): CustomStudyOptions | undefined {
  if (!isObj(raw)) return undefined
  const deckId = str(raw.deckId) || 'all'
  const status = CUSTOM_STUDY_STATUSES.includes(raw.status as CustomStudyStatus)
    ? (raw.status as CustomStudyStatus)
    : 'all'
  const kind = CUSTOM_STUDY_KINDS.includes(raw.kind as CustomStudyKind)
    ? (raw.kind as CustomStudyKind)
    : 'all'
  const tag = str(raw.tag) || undefined
  const script =
    raw.script === 'hiragana' || raw.script === 'katakana'
      ? (raw.script as KanaScriptFilter)
      : undefined
  const order =
    raw.order === 'random' || raw.order === 'deck'
      ? (raw.order as CustomStudyOrder)
      : undefined
  return {
    deckId,
    status,
    kind,
    ...(tag ? { tag } : {}),
    ...(script ? { script } : {}),
    ...(raw.knownCharsOnly === true ? { knownCharsOnly: true } : {}),
    limit: nonNegativeInt(raw.limit, 50),
    ...(raw.sessionSize === undefined
      ? {}
      : { sessionSize: nonNegativeInt(raw.sessionSize) }),
    ...(order ? { order } : {}),
  }
}

function normalizeChunk(raw: unknown, cardMap: Map<string, Card>): SessionChunk | undefined {
  if (!isObj(raw) || !Array.isArray(raw.pool)) return undefined
  const size = nonNegativeInt(raw.size)
  const rawOffset = nonNegativeInt(raw.offset)
  if (size <= 0) return undefined

  let offset = 0
  const pool: QueueItem[] = []
  raw.pool.forEach((item, index) => {
    const normalized = normalizeQueueItem(item)
    if (!normalized) return
    const card = cardMap.get(normalized.cardId)
    if (!card || card.suspended) return
    if (index < rawOffset) offset += 1
    pool.push(normalized)
  })
  if (!pool.length) return undefined
  return { pool, size, offset }
}

/**
 * Проверяет и нормализует сохранённую сессию под текущие карточки и колоды.
 * Возвращает undefined, если продолжать нечего.
 */
export function resolveSavedSession(
  raw: unknown,
  cards: Card[],
  decks: Deck[],
): SavedSession | undefined {
  if (!isObj(raw)) return undefined
  const deckId = str(raw.deckId)
  if (!deckId) return undefined
  if (!Array.isArray(raw.items)) return undefined

  const rawQueue = raw.items
    .map(normalizeQueueItem)
    .filter((item): item is QueueItem => item !== null)
  if (!rawQueue.length) return undefined

  const pos = raw.pos
  if (typeof pos !== 'number' || !Number.isInteger(pos) || pos < 0 || pos >= rawQueue.length) {
    return undefined
  }

  const savedAt =
    typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) && raw.savedAt > 0
      ? raw.savedAt
      : undefined
  if (!savedAt) return undefined

  const cardMap = new Map(cards.map((card) => [card.id, card]))
  const custom = normalizeCustomOptions(raw.custom)
  if (!custom && deckId !== 'all' && !decks.some((deck) => deck.id === deckId)) {
    return undefined
  }

  let newPos = 0
  const items: QueueItem[] = []
  rawQueue.forEach((item, index) => {
    const card = cardMap.get(item.cardId)
    if (!card || card.suspended) return
    if (index < pos) newPos += 1
    items.push(item)
  })
  if (newPos >= items.length) return undefined

  const title = str(raw.title) || undefined
  const relatedKanjiRaw = str(raw.relatedKanji)
  const relatedKanji = isSingleKanji(relatedKanjiRaw) ? relatedKanjiRaw : undefined
  const mode = STUDY_MODES.includes(raw.mode as StudyMode)
    ? (raw.mode as StudyMode)
    : 'reading'
  const mistakes = normalizeMistakes(raw.mistakes, cardMap)
  const chunk = normalizeChunk(raw.chunk, cardMap)

  return {
    deckId,
    items,
    pos: newPos,
    mode,
    ...(title ? { title } : {}),
    ...(custom ? { custom } : {}),
    ...(relatedKanji ? { relatedKanji } : {}),
    stats: normalizeStats(raw.stats, savedAt),
    mistakes,
    ...(chunk ? { chunk } : {}),
    savedAt,
  }
}
