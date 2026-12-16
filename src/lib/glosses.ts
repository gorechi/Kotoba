import type { AppData, TextGloss } from '../types'
import type { TextToken } from './analysis/text-tokens'
import {
  isPosDictionaryLoaded,
  lookupDictionaryWordSync,
  type DictionaryLookup,
} from './analysis/pos-dictionary'

/** Одно найденное вхождение пометки в текст. */
interface TextGlossMatch {
  start: number
  end: number
  term: string
  gloss: string
}

interface GlossIdentity {
  lemma?: string
  pos?: string
  entryId?: number
  variantIds?: number[]
  kinds?: string[]
}

interface GlossTarget extends GlossIdentity {
  term: string
}

/** Координаты выделенного фрагмента и токены текста для определения леммы. */
export interface GlossContext {
  tokens?: TextToken[]
  start?: number
  end?: number
}

interface GlossCandidate extends TextGlossMatch {
  exact: boolean
  order: number
}

function normalizeValue(value: string | undefined): string {
  return (value ?? '').trim().normalize('NFC')
}

function tokenForTerm(
  term: string,
  context: GlossContext | undefined,
): TextToken | undefined {
  const tokens = context?.tokens
  if (!tokens?.length) return undefined
  if (context?.start !== undefined && context?.end !== undefined) {
    const exact = tokens.find(
      (token) =>
        token.kind === 'word' &&
        token.known &&
        token.start === context.start &&
        token.end === context.end,
    )
    if (exact) return exact
  }
  const clean = normalizeValue(term)
  return tokens.find(
    (token) =>
      token.kind === 'word' &&
      token.known &&
      normalizeValue(token.surface) === clean,
  )
}

function identityForToken(token: TextToken): GlossIdentity | undefined {
  const lemma = normalizeValue(token.base)
  if (!lemma || token.kind !== 'word' || !token.known) return undefined
  const entry = isPosDictionaryLoaded()
    ? lookupDictionaryWordSync(lemma)
    : null
  return {
    lemma,
    ...(token.pos ? { pos: token.pos } : {}),
    ...(entry
      ? {
          entryId: entry.id,
          variantIds: entry.variantIds,
          kinds: entry.kinds,
        }
      : {}),
  }
}

/** Словарная лемма и признаки выделенного фрагмента. */
export function resolveGlossIdentity(
  term: string,
  context?: GlossContext,
): GlossIdentity | undefined {
  const token = tokenForTerm(term, context)
  return token ? identityForToken(token) : undefined
}

function sameGlossTarget(a: GlossTarget, b: GlossTarget): boolean {
  const aLemma = normalizeValue(a.lemma)
  const bLemma = normalizeValue(b.lemma)
  const aTerm = normalizeValue(a.term)
  const bTerm = normalizeValue(b.term)
  const aPos = a.pos ?? ''
  const bPos = b.pos ?? ''

  if (a.entryId !== undefined && b.entryId !== undefined) {
    if (a.entryId !== b.entryId) return false
    if (aPos && bPos && aPos !== bPos) return false
    return true
  }
  if (aLemma && bLemma) {
    if (aLemma !== bLemma) return false
    if (aPos && bPos && aPos !== bPos) return false
    return true
  }
  if (aLemma && bTerm === aLemma) return true
  if (bLemma && aTerm === bLemma) return true
  return aTerm === bTerm
}

/** Находит пометку для написанной формы с учётом леммы и статьи. */
export function findGlossEntry(
  glosses: TextGloss[],
  term: string,
  context?: GlossContext,
): TextGloss | undefined {
  const cleanTerm = term.trim()
  if (!cleanTerm) return undefined
  const identity = resolveGlossIdentity(cleanTerm, context)
  const target: GlossTarget = {
    term: cleanTerm,
    ...(identity ?? {}),
  }
  return glosses.find((entry) => sameGlossTarget(entry, target))
}

/**
 * Добавляет или обновляет пометку к фрагменту текста.
 * Для известных слов пометка хранит лемму и словарную статью, а исходное
 * написание остаётся в `term`. Пустой перевод удаляет пометку.
 */
export function setTextGloss(
  current: AppData,
  textId: string,
  term: string,
  gloss: string | null,
  context?: GlossContext,
): AppData {
  const cleanTerm = term.trim()
  if (!cleanTerm) return current
  const cleanGloss = gloss?.trim() ?? ''
  const identity = resolveGlossIdentity(cleanTerm, context)
  const target: GlossTarget = {
    term: cleanTerm,
    ...(identity ?? {}),
  }

  return {
    ...current,
    texts: current.texts.map((text) => {
      if (text.id !== textId) return text
      let found = false
      const glosses: TextGloss[] = []
      for (const entry of text.glosses ?? []) {
        if (!sameGlossTarget(entry, target)) {
          glosses.push(entry)
          continue
        }
        found = true
        if (!cleanGloss) continue
        const merged: TextGloss = {
          ...entry,
          gloss: cleanGloss,
          ...(identity ?? {}),
        }
        glosses.push(merged)
      }
      if (!found && cleanGloss) {
        glosses.push({ term: cleanTerm, gloss: cleanGloss, ...(identity ?? {}) })
      }
      return { ...text, glosses }
    }),
  }
}

function posMatchesKinds(pos: string, kinds: string[]): boolean {
  if (pos === '動詞') return kinds.includes('verb')
  if (pos === '形容詞') return kinds.includes('adjective')
  if (pos === '名詞') {
    return kinds.includes('noun') || kinds.includes('naAdjective')
  }
  if (pos === '副詞') return kinds.includes('adverb')
  return true
}

function tokenMatchesGloss(
  entry: TextGloss,
  token: TextToken,
  entryCache: Map<string, DictionaryLookup | null>,
): boolean {
  const lemma = normalizeValue(entry.lemma)
  if (!lemma || token.kind !== 'word' || !token.known) return false
  const tokenLemma = normalizeValue(token.base)
  if (!tokenLemma) return false

  if (entry.pos) {
    if (token.pos && entry.pos !== token.pos) return false
  } else if (entry.kinds?.length && token.pos) {
    if (!posMatchesKinds(token.pos, entry.kinds)) return false
  }

  let tokenEntry: DictionaryLookup | null = null
  if (isPosDictionaryLoaded()) {
    if (!entryCache.has(tokenLemma)) {
      entryCache.set(tokenLemma, lookupDictionaryWordSync(tokenLemma))
    }
    tokenEntry = entryCache.get(tokenLemma) ?? null
  }

  if (entry.entryId !== undefined) {
    if (tokenEntry) {
      if (tokenEntry.id !== entry.entryId) return false
    } else if (tokenLemma !== lemma) {
      return false
    }
  } else if (tokenLemma !== lemma) {
    return false
  }

  const ambiguous =
    (entry.variantIds?.length ?? 0) > 1 ||
    (tokenEntry?.variantIds.length ?? 0) > 1
  if (ambiguous && tokenLemma !== lemma) return false
  return true
}

/**
 * Ищет все вхождения пометок. Точные совпадения и более длинные фрагменты
 * приоритетнее. Известные слова дополнительно ищутся по лемме и статье;
 * неизвестные слова сравниваются по точному написанию.
 */
export function findGlossMatches(
  text: string,
  glosses: TextGloss[],
  tokens?: TextToken[],
  offset = 0,
): TextGlossMatch[] {
  const entries = glosses
    .map((entry) => ({
      ...entry,
      term: entry.term.trim(),
      gloss: entry.gloss.trim(),
      lemma: entry.lemma ? normalizeValue(entry.lemma) : undefined,
    }))
    .filter((entry) => entry.term && entry.gloss)

  if (entries.length === 0 || !text) return []

  const candidates: GlossCandidate[] = []
  const entryCache = new Map<string, DictionaryLookup | null>()
  const limit = offset + text.length

  // Старые пометки без метаданных получают лемму по токену с тем же написанием.
  if (tokens?.length) {
    for (const entry of entries) {
      if (entry.lemma) continue
      const clean = normalizeValue(entry.term)
      const token = tokens.find(
        (item) =>
          item.kind === 'word' &&
          item.known &&
          item.start >= offset &&
          item.end <= limit &&
          (normalizeValue(item.surface) === clean ||
            normalizeValue(item.base) === clean),
      )
      if (!token) continue
      const identity = identityForToken(token)
      if (identity) Object.assign(entry, identity)
    }
  }

  entries.forEach((entry, order) => {
    const byLemma = Boolean(entry.lemma && tokens?.length)
    if (!byLemma) {
      let index = text.indexOf(entry.term)
      while (index !== -1) {
        candidates.push({
          start: index,
          end: index + entry.term.length,
          term: entry.term,
          gloss: entry.gloss,
          exact: true,
          order,
        })
        index = text.indexOf(entry.term, index + 1)
      }
    }

    if (!byLemma) return
    for (const token of tokens ?? []) {
      if (token.start < offset || token.end > limit) continue
      if (!tokenMatchesGloss(entry, token, entryCache)) continue
      candidates.push({
        start: token.start - offset,
        end: token.end - offset,
        term: entry.term,
        gloss: entry.gloss,
        exact: normalizeValue(token.surface) === normalizeValue(entry.term),
        order,
      })
    }
  })

  if (candidates.length === 0) return []

  candidates.sort((a, b) => {
    const lengthDiff = b.end - b.start - (a.end - a.start)
    if (lengthDiff !== 0) return lengthDiff
    const exactDiff = Number(b.exact) - Number(a.exact)
    if (exactDiff !== 0) return exactDiff
    if (a.start !== b.start) return a.start - b.start
    return a.order - b.order
  })

  const selected: GlossCandidate[] = []
  for (const candidate of candidates) {
    const overlaps = selected.some(
      (item) => candidate.start < item.end && item.start < candidate.end,
    )
    if (!overlaps) selected.push(candidate)
  }

  return selected
    .sort((a, b) => a.start - b.start)
    .map(({ start, end, term, gloss }) => ({ start, end, term, gloss }))
}
