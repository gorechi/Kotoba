import type { Card, CardTemplate, DuplicateAction } from '../types'
import {
  lookupWordBase,
  lookupWordIdentity,
  normalizeWordReading,
  readingForWordBase,
  type WordBaseIdentity,
} from './analysis'
import { isWordLikeTemplate } from './card-templates'

interface DuplicateForms {
  kanaForm?: string
  kanjiForm?: string
  meaning?: string
  template?: CardTemplate
}

function normalizeValue(value: string | undefined): string {
  return (value ?? '').trim().normalize('NFC')
}

function normalizeMeaning(value: string | undefined): string {
  return normalizeValue(value).toLowerCase()
}

function hasExactMatch(card: Card, known: Set<string>): boolean {
  const values = [card.front, card.kanaForm ?? '', card.kanjiForm ?? '']
  return values.some((item) => {
    const normalized = normalizeValue(item)
    return Boolean(normalized) && known.has(normalized)
  })
}

interface DuplicateIdentityApi {
  lookupWordBase: typeof lookupWordBase
  lookupWordIdentity: typeof lookupWordIdentity
  readingForWordBase: typeof readingForWordBase
}

const DEFAULT_IDENTITY_API: DuplicateIdentityApi = {
  lookupWordBase,
  lookupWordIdentity,
  readingForWordBase,
}

function isLexicalTemplate(template: CardTemplate | undefined): boolean {
  return template === undefined || isWordLikeTemplate(template)
}

function primaryCardValue(card: Card): string {
  return (
    normalizeValue(card.kanjiForm) ||
    normalizeValue(card.front) ||
    normalizeValue(card.kanaForm)
  )
}

async function cardReading(
  base: WordBaseIdentity,
  kanaForm: string | undefined,
  api: DuplicateIdentityApi,
): Promise<string> {
  const explicit = base.exact ? normalizeWordReading(kanaForm) : ''
  return explicit || (await api.readingForWordBase(base))
}

function sameKinds(a: WordBaseIdentity, b: WordBaseIdentity): boolean {
  return a.kinds.join('|') === b.kinds.join('|')
}

function meaningsDiffer(
  a: WordBaseIdentity,
  b: WordBaseIdentity,
  meaningA: string,
  meaningB: string,
): boolean {
  const ambiguous = a.variantIds.length > 1 || b.variantIds.length > 1
  if (!ambiguous) return false
  const left = normalizeMeaning(meaningA)
  const right = normalizeMeaning(meaningB)
  return Boolean(left && right && left !== right)
}

function sameArticle(
  a: WordBaseIdentity,
  b: WordBaseIdentity,
  meaningA: string,
  meaningB: string,
): boolean {
  if (a.entryId !== b.entryId) {
    // Кана-написание может ссылаться сразу на несколько омонимов.
    // Совпадает с конкретной статьёй только при одинаковом значении.
    const linked =
      a.variantIds.includes(b.entryId) || b.variantIds.includes(a.entryId)
    if (!linked) return false
    const left = normalizeMeaning(meaningA)
    const right = normalizeMeaning(meaningB)
    if (!left || !right || left !== right) return false
  }
  if (meaningsDiffer(a, b, meaningA, meaningB)) return false
  return true
}

export type DuplicateReason = 'exact' | 'lemma' | 'article'

export interface DuplicateMatch {
  card: Card
  reason: DuplicateReason
}

/**
 * Карточки с тем же написанием или той же каной/кандзи-формой.
 * Для известных словарю слов дополнительно сравниваются словарная статья,
 * часть речи и чтение: формы одного глагола считаются дубликатом, а
 * омонимы с разными значениями — нет. Неизвестные слова сравниваются как раньше.
 */
export async function findDuplicateMatches(
  cards: Card[],
  front: string,
  forms: DuplicateForms = {},
  api: DuplicateIdentityApi = DEFAULT_IDENTITY_API,
): Promise<DuplicateMatch[]> {
  const value = normalizeValue(front)
  const known = new Set(
    [value, normalizeValue(forms.kanaForm), normalizeValue(forms.kanjiForm)].filter(
      Boolean,
    ),
  )
  if (known.size === 0 || cards.length === 0) return []

  const lexical = isLexicalTemplate(forms.template)
  const incoming = lexical && value ? await api.lookupWordIdentity(value) : null
  let incomingReading = incoming?.reading ?? ''
  if (incoming?.exact) {
    incomingReading =
      normalizeWordReading(forms.kanaForm) || incomingReading
  }

  const result: DuplicateMatch[] = []
  for (const card of cards) {
    if (incoming && isLexicalTemplate(card.template)) {
      const base = await api.lookupWordBase(primaryCardValue(card))
      if (base) {
        if (!sameArticle(incoming, base, forms.meaning ?? '', card.meaning)) {
          continue
        }
        if (!sameKinds(incoming, base)) continue
        const reading = await cardReading(base, card.kanaForm, api)
        if (reading && incomingReading && reading !== incomingReading) {
          continue
        }
        const exact = hasExactMatch(card, known)
        result.push({
          card,
          reason: exact
            ? 'exact'
            : incoming.lemma === base.lemma
              ? 'lemma'
              : 'article',
        })
        continue
      }
    }
    if (hasExactMatch(card, known)) {
      result.push({ card, reason: 'exact' })
    }
  }
  return result
}

/** Карточки с тем же написанием или той же каной/кандзи-формой. */
export async function findDuplicateCards(
  cards: Card[],
  front: string,
  forms: DuplicateForms = {},
  api: DuplicateIdentityApi = DEFAULT_IDENTITY_API,
): Promise<Card[]> {
  return (await findDuplicateMatches(cards, front, forms, api)).map(
    (match) => match.card,
  )
}

type DuplicateOutcome = 'create' | 'ask' | 'deny'

/** Что делать с найденными дубликатами при текущей настройке. */
export function duplicateOutcome(
  duplicates: Card[],
  action: DuplicateAction,
): DuplicateOutcome {
  if (duplicates.length === 0 || action === 'ignore') return 'create'
  return action === 'deny' ? 'deny' : 'ask'
}
