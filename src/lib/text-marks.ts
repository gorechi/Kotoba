import type { Card, Deck, TextMark } from '../types'
import {
  isPosDictionaryLoaded,
  lookupDictionaryWordSync,
  type DictionaryLookup,
} from './analysis/pos-dictionary'
import type { TextToken } from './analysis/text-tokens'
import { isProtectedDeck } from './content'
import { deinflect, isInflectable } from './deinflect'
import { splitWords, wordBoundaries } from './words'

interface Candidate {
  front: string
  cardIds: string[]
}

/** Максимальная длина формы, которую пробуем деинфлектировать. */
const MAX_SPAN = 16

/** Части речи, которые не связываем с карточками через словарь. */
const FUNCTION_POS = new Set([
  '助詞',
  '助動詞',
  '接頭詞',
  '記号',
  'フィラー',
])

/** Словарные значения, которые считаем самостоятельными словами. */
const CONTENT_KINDS = new Set([
  'noun',
  'verb',
  'adjective',
  'naAdjective',
  'adverb',
])

/** Кэш словарных лемм для уже разобранного токенами текста. */
const dictionaryCacheByTokens = new WeakMap<
  TextToken[],
  Map<string, DictionaryLookup | null>
>()

function dictionaryCacheFor(
  tokens?: TextToken[],
): Map<string, DictionaryLookup | null> {
  if (!tokens) return new Map()
  let cache = dictionaryCacheByTokens.get(tokens)
  if (!cache) {
    cache = new Map()
    dictionaryCacheByTokens.set(tokens, cache)
  }
  return cache
}

/** Символы, через которые форма точно не продолжается. */
const STOP_CHARS = new Set([
  '。',
  '、',
  '！',
  '？',
  '!',
  '?',
  '…',
  '.',
  ',',
  '「',
  '」',
  '『',
  '』',
  '（',
  '）',
  '(',
  ')',
  ' ',
  '\n',
  '\r',
  '\t',
])

/** Частицы, после которых служебный глагол может начинать новое слово. */
const PARTICLES = new Set(['は', 'が', 'を', 'に', 'と', 'も', 'の', 'へ', 'や', 'か', 'ね', 'よ'])

/**
 * Обломки спряжения, с которых не надо начинать новый разбор, если перед
 * ними стоит часть другого слова: иначе «した» внутри «行きました» станет
 * отдельным глаголом «する».
 */
const AUXILIARY_STARTS = new Set([
  'た',
  'て',
  'で',
  'だ',
  'ま',
  'まし',
  'ました',
  'ます',
  'ませ',
  'ません',
  'し',
  'した',
  'して',
  'き',
  'きまし',
  'きます',
  'くれ',
  'ください',
  'しまう',
  'しまった',
  'しまって',
  'いる',
  'いた',
  'いて',
  'います',
  'いません',
  'いました',
  'おく',
  'おいた',
  'おいて',
  'みる',
  'みた',
  'みて',
  'ある',
  'あった',
  'あって',
  'ながら',
  'たい',
  'そう',
  'すぎる',
  'すぎた',
  'すぎて',
])

/** Служебный обломок внутри другого слова, с которого нельзя начинать разбор. */
export function isAuxiliaryFragment(
  body: string,
  start: number,
  word: string,
): boolean {
  if (!AUXILIARY_STARTS.has(word) || start <= 0) return false
  const previous = body[start - 1]
  return !PARTICLES.has(previous) && !STOP_CHARS.has(previous)
}

/** Карточки, которые участвуют в связывании текста. Стандартные азбуки не считаем. */
export function cardsForTextSearch(cards: Card[], decks: Deck[]): Card[] {
  const ignored = new Set(
    decks.filter(isProtectedDeck).map((deck) => deck.id),
  )
  return cards.filter((card) => !ignored.has(card.deckId))
}

/**
 * Ищет в тексте карточки: сначала точные совпадения по границам слов,
 * затем изменённые формы глаголов и прилагательных.
 */
export function buildTextMarks(
  body: string,
  cards: Card[],
  tokens?: TextToken[],
): TextMark[] {
  if (!body) return []

  const grouped = new Map<string, string[]>()
  for (const card of cards) {
    const surfaces = [
      card.front,
      card.kanaForm ?? '',
      card.kanjiForm ?? '',
    ]
      .map((value) => value.trim())
      .filter(Boolean)
    for (const surface of new Set(surfaces)) {
      const ids = grouped.get(surface)
      if (!ids) {
        grouped.set(surface, [card.id])
        continue
      }
      if (!ids.includes(card.id)) ids.push(card.id)
    }
  }
  if (grouped.size === 0) return []

  const byFirst = new Map<string, Candidate[]>()
  for (const [front, cardIds] of grouped) {
    const first = front[0]
    const candidates = byFirst.get(first)
    const item = { front, cardIds }
    if (!candidates) byFirst.set(first, [item])
    else candidates.push(item)
  }
  for (const candidates of byFirst.values()) {
    candidates.sort((a, b) => b.front.length - a.front.length)
  }

  const boundaries = tokens
    ? new Set([...tokens.map((token) => token.start), body.length])
    : wordBoundaries(body)
  const words = tokens ? [] : splitWords(body)
  const starts = tokens
    ? tokens
        .filter(
          (token) => token.kind !== 'space' && token.kind !== 'punctuation',
        )
        .map((token) => token.start)
    : words.map((word) => word.start)
  const tokenByStart = tokens
    ? new Map(
        tokens
          .filter((token) => token.kind === 'word')
          .map((token) => [token.start, token]),
      )
    : null
  const tokenEnds = tokenByStart
    ? new Map(
        [...tokenByStart.values()].map((token) => [token.start, token.end]),
      )
    : null
  const wordAt = new Map(words.map((word) => [word.start, word.text]))
  const wordStarts = tokens
    ? new Set(
        tokens
          .filter((token) => token.kind === 'word')
          .map((token) => token.start),
      )
    : new Set(
        words.filter((word) => word.wordLike).map((word) => word.start),
      )
  const deinflectCache = new Map<string, string[]>()
  const dictionaryCache = dictionaryCacheFor(tokens)

  const dictionaryCardIds = (token: TextToken): string[] => {
    if (!token.known || token.kind !== 'word') return []
    if (token.pos && FUNCTION_POS.has(token.pos)) return []
    const base = token.base?.trim()
    if (!base) return []
    const ids = grouped.get(base)
    if (!ids) return []

    let entry = dictionaryCache.get(base)
    if (entry === undefined) {
      if (!isPosDictionaryLoaded()) return []
      entry = lookupDictionaryWordSync(base)
      dictionaryCache.set(base, entry)
    }
    if (!entry) return []
    if (!entry.kinds.some((kind) => CONTENT_KINDS.has(kind))) return []
    return ids
  }

  const canStartDeinflection = (start: number): boolean => {
    if (!wordStarts.has(start)) return false
    if (tokens) return true
    const word = wordAt.get(start)
    return !word || !isAuxiliaryFragment(body, start, word)
  }

  const exactAt = (start: number): Candidate | undefined => {
    const candidates = byFirst.get(body[start])
    if (!candidates) return undefined
    return candidates.find(
      (item) =>
        body.startsWith(item.front, start) &&
        (!boundaries ||
          (boundaries.has(start) &&
            boundaries.has(start + item.front.length))),
    )
  }

  const deinflectedAt = (
    start: number,
  ): { end: number; cardIds: string[] } | null => {
    if (tokenEnds) {
      const tokenEnd = tokenEnds.get(start)
      if (!tokenEnd) return null
      const token = tokenByStart?.get(start)
      const dictionaryIds = token ? dictionaryCardIds(token) : []
      for (let end = tokenEnd; end > start + 1; end -= 1) {
        const surface = body.slice(start, end)
        if (!isInflectable(surface)) continue

        let forms = deinflectCache.get(surface)
        if (!forms) {
          forms = deinflect(surface)
          deinflectCache.set(surface, forms)
        }

        const cardIds: string[] = []
        for (const form of forms) {
          const ids = grouped.get(form)
          if (!ids) continue
          for (const id of ids) {
            if (!cardIds.includes(id)) cardIds.push(id)
          }
        }
        if (cardIds.length > 0) {
          for (const id of dictionaryIds) {
            if (!cardIds.includes(id)) cardIds.push(id)
          }
          return { end: tokenEnd, cardIds }
        }
      }
      if (dictionaryIds.length > 0) {
        return { end: tokenEnd, cardIds: [...dictionaryIds] }
      }
      return null
    }

    const limit = Math.min(body.length, start + MAX_SPAN)
    let stop = limit
    for (let index = start; index < limit; index += 1) {
      if (STOP_CHARS.has(body[index])) {
        stop = index
        break
      }
    }

    for (let end = stop; end > start + 1; end -= 1) {
      const surface = body.slice(start, end)
      if (!isInflectable(surface)) continue

      let forms = deinflectCache.get(surface)
      if (!forms) {
        forms = deinflect(surface)
        deinflectCache.set(surface, forms)
      }

      const cardIds: string[] = []
      for (const form of forms) {
        const ids = grouped.get(form)
        if (!ids) continue
        for (const id of ids) {
          if (!cardIds.includes(id)) cardIds.push(id)
        }
      }
      if (cardIds.length > 0) return { end, cardIds }
    }
    return null
  }

  const marks: TextMark[] = []
  let lastEnd = 0
  for (const start of starts) {
    if (start < lastEnd) continue

    const exact = exactAt(start)
    if (exact) {
      marks.push({
        start,
        end: start + exact.front.length,
        cardIds: [...exact.cardIds],
      })
      lastEnd = start + exact.front.length
      continue
    }

    const inflected = canStartDeinflection(start) ? deinflectedAt(start) : null
    if (inflected) {
      marks.push({ start, end: inflected.end, cardIds: inflected.cardIds })
      lastEnd = inflected.end
    }
  }
  return marks
}

/**
 * Карточки, подходящие к выделенному тексту: точное написание или
 * словарная форма после обратного спряжения.
 */
export function cardsMatchingText(text: string, cards: Card[]): Card[] {
  const value = text.trim()
  if (!value) return []

  const clean = value
    .replace(/^[\s「『（(]+/u, '')
    .replace(/[\s。、！？!?…」』）)]+$/u, '')
  const variants = clean && clean !== value ? [value, clean] : [value]

  for (const variant of variants) {
    const exact = cards.filter((card) =>
      [card.front, card.kanaForm ?? '', card.kanjiForm ?? ''].some(
        (value) => value.trim() === variant,
      ),
    )
    if (exact.length > 0) return exact
  }

  const forms = new Set<string>()
  let hasInflected = false
  for (const variant of variants) {
    for (const form of deinflect(variant)) {
      forms.add(form)
      if (form !== variant) hasInflected = true
    }
  }
  if (!hasInflected) return []

  return cards.filter((card) => {
    const values = [card.front, card.kanaForm ?? '', card.kanjiForm ?? '']
      .map((value) => value.trim())
      .filter(Boolean)
    return (
      !values.some((value) => variants.includes(value)) &&
      values.some((value) => forms.has(value))
    )
  })
}

function overlaps(a: TextMark, b: TextMark): boolean {
  return a.start < b.end && b.start < a.end
}

/** Ручные пометки важнее автоматических: перекрытые автоматические убираются. */
export function mergeTextMarks(automatic: TextMark[], manual: TextMark[]): TextMark[] {
  const activeManual = manual.filter((mark) => mark.cardIds.length > 0)
  const automaticKept = automatic.filter(
    (mark) => !activeManual.some((manualMark) => overlaps(mark, manualMark)),
  )
  return [...automaticKept, ...activeManual].sort((a, b) => a.start - b.start)
}

export function sameMarks(a: TextMark[], b: TextMark[]): boolean {
  if (a.length !== b.length) return false
  return a.every((mark, index) => {
    const other = b[index]
    return (
      mark.start === other.start &&
      mark.end === other.end &&
      Boolean(mark.manual) === Boolean(other.manual) &&
      mark.cardIds.length === other.cardIds.length &&
      mark.cardIds.every((id, cardIndex) => id === other.cardIds[cardIndex])
    )
  })
}
