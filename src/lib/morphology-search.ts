import type { TextDocument } from '../types'
import { normalizeReadingKana } from './kanji-readings'
import {
  TEXT_TOKENIZER_VERSION,
  tokenizeText,
  type TextToken,
} from './analysis/text-tokens'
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

function articleIds(identity: WordIdentity): number[] {
  return identity.variantIds.length
    ? identity.variantIds
    : [identity.entryId]
}

function linkedArticle(a: WordIdentity, b: WordIdentity): boolean {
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
