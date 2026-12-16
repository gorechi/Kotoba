import type { Card, TextDocument } from '../types'
import { normalizeReadingKana } from './kanji-readings'
import {
  TEXT_TOKENIZER_VERSION,
  tokenizeText,
  type TextToken,
} from './analysis/text-tokens'
import {
  lookupDictionaryWord,
  type DictionaryLookup,
} from './analysis/pos-dictionary'
import {
  lookupWordIdentity,
  type WordIdentity,
} from './analysis/word-identity'

export type MorphologyReasonType = 'lemma' | 'reading' | 'exact'

export interface MorphologyReason {
  type: MorphologyReasonType
  term: string
}

export interface MorphologyMatch {
  start: number
  end: number
  reason: MorphologyReason
}

export interface MorphologySearchResult {
  /** Запрос разобран словарём и тело текста ищется морфологически. */
  active: boolean
  matches: Map<string, MorphologyMatch[]>
}

export interface CardMorphologySearchResult {
  /** Запрос разобран словарём и карточки ищутся морфологически. */
  active: boolean
  matches: Map<string, MorphologyReason>
}

export function morphologyReasonKey(type: MorphologyReasonType): string {
  if (type === 'lemma') return 'search.matchedByLemma'
  if (type === 'reading') return 'search.matchedByReading'
  return 'search.matchedByExact'
}

interface SearchUnit {
  start: number
  end: number
  normalizedSurface: string
  kind: TextToken['kind']
  known: boolean
  normalizedBase: string
  pos?: string
  identity: WordIdentity | null
}

interface CachedIndex {
  version: number
  body: string
  units: SearchUnit[]
}

const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u
const INDEX_CACHE_LIMIT = 128

const indexCache = new Map<string, CachedIndex>()
const identityCache = new Map<string, WordIdentity | null>()

function normalize(value: string | undefined): string {
  return (value ?? '').trim().normalize('NFC')
}

function normalizeKana(value: string | undefined): string {
  return normalizeReadingKana(value ?? '').normalize('NFC')
}

export function hasJapaneseText(value: string): boolean {
  return JAPANESE.test(value)
}

function cacheIndex(id: string, entry: CachedIndex): void {
  if (indexCache.has(id)) indexCache.delete(id)
  indexCache.set(id, entry)
  while (indexCache.size > INDEX_CACHE_LIMIT) {
    const oldest = indexCache.keys().next().value
    if (oldest === undefined) break
    indexCache.delete(oldest)
  }
}

async function resolveIdentity(base: string): Promise<WordIdentity | null> {
  if (identityCache.has(base)) return identityCache.get(base) ?? null
  let identity: WordIdentity | null = null
  try {
    identity = await lookupWordIdentity(base)
  } catch {
    identity = null
  }
  identityCache.set(base, identity)
  return identity
}

function isSearchableToken(token: TextToken): boolean {
  return token.kind !== 'space' && token.kind !== 'punctuation'
}

async function buildUnits(tokens: TextToken[]): Promise<SearchUnit[]> {
  const searchable = tokens.filter(isSearchableToken)
  const bases = [
    ...new Set(
      searchable
        .filter((token) => token.kind === 'word' && token.known)
        .map((token) => normalize(token.base || token.surface))
        .filter(Boolean),
    ),
  ]
  await Promise.all(bases.map(resolveIdentity))

  return searchable.map((token) => {
    const surface = normalize(token.surface)
    const base = normalize(token.base || token.surface)
    const identity =
      token.kind === 'word' && token.known && base
        ? identityCache.get(base) ?? null
        : null
    return {
      start: token.start,
      end: token.end,
      normalizedSurface: surface,
      kind: token.kind,
      known: token.known,
      normalizedBase: base,
      ...(token.pos ? { pos: token.pos } : {}),
      identity,
    }
  })
}

async function indexText(text: TextDocument): Promise<SearchUnit[]> {
  const cached = indexCache.get(text.id)
  if (
    cached &&
    cached.version === TEXT_TOKENIZER_VERSION &&
    cached.body === text.body
  ) {
    indexCache.delete(text.id)
    indexCache.set(text.id, cached)
    return cached.units
  }
  const tokens = await tokenizeText(text.body)
  const units = await buildUnits(tokens)
  cacheIndex(text.id, {
    version: TEXT_TOKENIZER_VERSION,
    body: text.body,
    units,
  })
  return units
}

function articleIds(
  identity: Pick<WordIdentity, 'entryId' | 'variantIds'>,
): number[] {
  return identity.variantIds.length
    ? identity.variantIds
    : [identity.entryId]
}

function linkedArticle(
  a: Pick<WordIdentity, 'entryId' | 'variantIds'>,
  b: Pick<WordIdentity, 'entryId' | 'variantIds'>,
): boolean {
  if (a.entryId === b.entryId) return true
  const left = articleIds(a)
  const right = articleIds(b)
  return left.some((id) => right.includes(id))
}

function matchWord(
  query: SearchUnit,
  token: SearchUnit,
): MorphologyReason | null {
  if (query.kind !== 'word' || token.kind !== 'word') return null
  if (!query.known || !token.known) {
    return !query.known &&
      !token.known &&
      query.normalizedSurface &&
      query.normalizedSurface === token.normalizedSurface
      ? { type: 'exact', term: query.normalizedSurface }
      : null
  }
  if (query.pos && token.pos && query.pos !== token.pos) return null

  const queryBase = query.normalizedBase
  const tokenBase = token.normalizedBase
  if (queryBase && tokenBase && queryBase === tokenBase) {
    return { type: 'lemma', term: query.identity?.lemma || queryBase }
  }

  if (query.identity && token.identity) {
    if (!linkedArticle(query.identity, token.identity)) return null
    const queryReading = normalizeKana(query.identity.reading)
    const tokenReading = normalizeKana(token.identity.reading)
    if (
      queryBase &&
      tokenBase &&
      queryBase !== tokenBase &&
      queryReading &&
      queryReading === tokenReading
    ) {
      return { type: 'reading', term: queryReading }
    }
    return {
      type: 'lemma',
      term: query.identity.lemma || queryBase || tokenBase,
    }
  }

  return null
}

function matchUnit(
  query: SearchUnit,
  token: SearchUnit,
): MorphologyReason | null {
  if (query.kind === 'word') return matchWord(query, token)
  if (token.kind === 'word' || query.kind !== token.kind) return null
  if (query.normalizedSurface === token.normalizedSurface) {
    return { type: 'exact', term: query.normalizedSurface }
  }
  if (
    query.normalizedBase &&
    query.normalizedBase === token.normalizedBase
  ) {
    return { type: 'exact', term: query.normalizedBase }
  }
  return null
}

function combineReason(
  queryUnits: SearchUnit[],
  reasons: MorphologyReason[],
): MorphologyReason {
  const typed = queryUnits
    .map((unit, index) => ({ unit, reason: reasons[index] }))
    .filter((item) => item.unit.kind === 'word')
  const chosen = typed.length
    ? typed.map((item) => item.reason)
    : reasons
  const terms = [...new Set(chosen.map((reason) => reason.term).filter(Boolean))]
  const types = new Set(chosen.map((reason) => reason.type))
  return {
    type: types.size === 1 ? chosen[0].type : 'exact',
    term: terms.join(', '),
  }
}

function findTextMatches(
  units: SearchUnit[],
  queryUnits: SearchUnit[],
): MorphologyMatch[] {
  if (!units.length || !queryUnits.length) return []
  const matches: MorphologyMatch[] = []

  if (queryUnits.length === 1) {
    const query = queryUnits[0]
    for (const token of units) {
      if (query.kind === 'word' && token.kind !== 'word') continue
      const reason = matchUnit(query, token)
      if (!reason) continue
      matches.push({ start: token.start, end: token.end, reason })
    }
    return matches
  }

  for (let index = 0; index + queryUnits.length <= units.length; index += 1) {
    const reasons: MorphologyReason[] = []
    let matched = true
    for (let offset = 0; offset < queryUnits.length; offset += 1) {
      const reason = matchUnit(queryUnits[offset], units[index + offset])
      if (!reason) {
        matched = false
        break
      }
      reasons.push(reason)
    }
    if (!matched) continue
    const last = units[index + queryUnits.length - 1]
    matches.push({
      start: units[index].start,
      end: last.end,
      reason: combineReason(queryUnits, reasons),
    })
    index += queryUnits.length - 1
  }

  return matches
}

/**
 * Ищет тексты по лемме, чтению и части речи. Токены текста и леммы
 * кешируются в памяти; при изменении тела текст переиндексируется.
 * Неизвестные запросы не активируют морфологический режим — для них
 * сохраняется обычный текстовый поиск.
 */
export async function searchLibraryMorphology(
  texts: TextDocument[],
  query: string,
): Promise<MorphologySearchResult> {
  const clean = query.trim()
  const inactive: MorphologySearchResult = {
    active: false,
    matches: new Map(),
  }
  if (!clean || !hasJapaneseText(clean)) return inactive

  const queryTokens = await tokenizeText(clean)
  const queryUnits = await buildUnits(queryTokens)
  const active = queryUnits.some(
    (unit) => unit.kind === 'word' && unit.known && unit.normalizedBase,
  )
  if (!active) return inactive

  const indexed = await Promise.all(
    texts.map(async (text) => ({
      text,
      units: await indexText(text),
    })),
  )
  const matches = new Map<string, MorphologyMatch[]>()
  for (const { text, units } of indexed) {
    const found = findTextMatches(units, queryUnits)
    if (found.length > 0) matches.set(text.id, found)
  }
  return { active: true, matches }
}

function cardForms(card: Card): string[] {
  return [
    ...new Set(
      [card.kanjiForm, card.front, card.kanaForm]
        .map((value) => normalize(value))
        .filter(Boolean),
    ),
  ]
}

function matchCardForm(
  query: SearchUnit,
  form: string,
  entry: DictionaryLookup | null,
): MorphologyReason | null {
  if (query.kind !== 'word' || !query.known) return null
  const value = normalize(form)
  const queryBase = query.normalizedBase
  const querySurface = query.normalizedSurface

  if (query.identity && entry) {
    if (
      query.identity.kinds.length > 0 &&
      entry.kinds.length > 0 &&
      !query.identity.kinds.some((kind) =>
        entry.kinds.includes(kind as (typeof entry.kinds)[number]),
      )
    ) {
      return null
    }
    if (queryBase && queryBase === value) {
      return { type: 'lemma', term: query.identity.lemma || queryBase }
    }
    if (
      !linkedArticle(query.identity, {
        entryId: entry.id,
        variantIds: entry.variantIds,
      })
    ) {
      return null
    }
    const reading = normalizeKana(query.identity.reading)
    if (reading) return { type: 'reading', term: reading }
    return {
      type: 'lemma',
      term: queryBase || query.identity.lemma || value,
    }
  }

  if (queryBase && value === queryBase) {
    return { type: 'lemma', term: queryBase }
  }
  if (querySurface && value === querySurface) {
    return { type: 'lemma', term: queryBase || querySurface }
  }
  return null
}

function cardReasonRank(reason: MorphologyReason): number {
  if (reason.type === 'lemma') return 0
  if (reason.type === 'reading') return 1
  return 2
}

/**
 * Ищет карточки по лемме, чтению и части речи без отдельного индекса:
 * для пары тысяч коротких карточек достаточно проверить их формы на лету.
 * Фразы с несколькими токенами оставляют обычному текстовому поиску.
 */
export async function searchCardsMorphology(
  cards: Card[],
  query: string,
): Promise<CardMorphologySearchResult> {
  const clean = query.trim()
  const inactive: CardMorphologySearchResult = {
    active: false,
    matches: new Map(),
  }
  if (!clean || !hasJapaneseText(clean)) return inactive

  const queryTokens = await tokenizeText(clean)
  const queryUnits = await buildUnits(queryTokens)
  const active = queryUnits.some(
    (unit) => unit.kind === 'word' && unit.known && unit.normalizedBase,
  )
  if (!active || queryUnits.length !== 1) return inactive

  const queryUnit = queryUnits[0]
  const matched = await Promise.all(
    cards.map(async (card) => {
      const reasons: MorphologyReason[] = []
      for (const form of cardForms(card)) {
        const entry = await lookupDictionaryWord(form)
        const reason = matchCardForm(queryUnit, form, entry)
        if (reason) reasons.push(reason)
      }
      if (reasons.length === 0) return null
      const best = [...reasons].sort(
        (a, b) => cardReasonRank(a) - cardReasonRank(b),
      )[0]
      return [card.id, best] as const
    }),
  )

  const matches = new Map<string, MorphologyReason>()
  for (const item of matched) {
    if (item) matches.set(item[0], item[1])
  }
  return { active: true, matches }
}
