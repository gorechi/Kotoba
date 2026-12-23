import { toRomaji } from 'wanakana'
import type { Card } from '../types'
import { isSingleKanji } from './card-text'
import { isWordLikeTemplate } from './card-templates'
import { toCyrillic } from './cyrillic'
import { findDuplicateCards } from './duplicates'
import { normalizeReadingKana } from './kanji-readings'
import { proposalFromHint, type TextCardProposal } from './text-card'
import { analyze, type AnalyzedToken } from './analysis/analyzer'
import {
  analyzeWordHint,
  type HintTranscription,
} from './analysis/word-hint'

export interface PhraseBreakdownBaseToken {
  id: string
  start: number
  end: number
  surface: string
  lemma: string
  readingKana: string
  readingTranscription: string
  posKey: string | null
  canCreate: boolean
  proposal?: TextCardProposal
}

export interface PhraseBreakdownToken extends PhraseBreakdownBaseToken {
  card: Card | null
}

export interface PhraseBreakdownOptions {
  transcription?: HintTranscription
  preferredDeckId?: string
  /** Не привязывать слова разбора к этой карточке (например, к самой фразе). */
  excludeCardId?: string
}

const CACHE_LIMIT = 64
const analysisCache = new Map<string, PhraseBreakdownBaseToken[]>()

function transcribeKana(
  kana: string,
  transcription: HintTranscription,
): string {
  if (!kana) return ''
  return transcription === 'cyrillic'
    ? toCyrillic(kana)
    : toRomaji(kana).toLowerCase()
}

function isJoiningPart(token: AnalyzedToken): boolean {
  if (token.pos === '助動詞' || token.pos === '助詞') return true
  if (token.posDetail1 === '接尾') return true
  return (
    (token.pos === '動詞' || token.pos === '形容詞') &&
    token.posDetail1 === '非自立'
  )
}

function mainTokenFor(tokens: AnalyzedToken[]): AnalyzedToken {
  return tokens.find((token) => !isJoiningPart(token)) ?? tokens[0]
}

function isSuruVerb(token: AnalyzedToken): boolean {
  return (
    token.known &&
    token.pos === '動詞' &&
    token.posDetail1 === '自立' &&
    token.base === 'する'
  )
}

/**
 * Приклеивает окончания и служебные части к предыдущему слову, чтобы
 * «飲みます» было одним словом, «勉強します» — одним глаголом, а «です»
 * после существительного или междометия осталось отдельным токеном.
 */
function joinsGroup(group: AnalyzedToken[], token: AnalyzedToken): boolean {
  const previous = mainTokenFor(group)
  const hasSuruVerb = group.some(isSuruVerb)
  if (isSuruVerb(token)) {
    return (
      !hasSuruVerb &&
      previous.pos === '名詞' &&
      previous.posDetail1 === 'サ変接続'
    )
  }
  if (token.pos === '助動詞') {
    return (
      previous.pos === '動詞' ||
      previous.pos === '形容詞' ||
      previous.pos === '助動詞' ||
      hasSuruVerb
    )
  }
  if (token.pos === '助詞') {
    return (
      token.posDetail1 === '接続助詞' &&
      (previous.pos === '動詞' ||
        previous.pos === '形容詞' ||
        hasSuruVerb)
    )
  }
  if (token.posDetail1 === '接尾') return true
  if (
    (token.pos === '動詞' || token.pos === '形容詞') &&
    token.posDetail1 === '非自立'
  ) {
    return (
      previous.pos === '動詞' ||
      previous.pos === '形容詞' ||
      hasSuruVerb
    )
  }
  return false
}

function rawPosKey(
  token: AnalyzedToken,
  includeContent: boolean,
): string | null {
  if (token.pos === '助動詞') return 'pos.auxiliary'
  if (token.pos === '感動詞') return 'pos.interjection'
  if (token.pos === '接続詞') return 'pos.conjunction'
  if (token.pos === '連体詞') return 'pos.adnominal'
  if (!includeContent) return null
  if (token.pos === '名詞') {
    return token.posDetail1 === '形容動詞語幹'
      ? 'pos.naAdjective'
      : 'pos.noun'
  }
  if (token.pos === '動詞') return 'pos.verb'
  if (token.pos === '形容詞') return 'pos.adjective'
  if (token.pos === '副詞') return 'pos.adverb'
  return null
}

function cacheKey(text: string, transcription: HintTranscription): string {
  return `${transcription}\u0000${text}`
}

function remember(key: string, tokens: PhraseBreakdownBaseToken[]): void {
  if (analysisCache.has(key)) analysisCache.delete(key)
  analysisCache.set(key, tokens)
  while (analysisCache.size > CACHE_LIMIT) {
    const oldest = analysisCache.keys().next().value
    if (oldest === undefined) break
    analysisCache.delete(oldest)
  }
}

/**
 * Разбирает фразу на слова: поверхность, лемма, чтение, часть речи
 * и предложение карточки для создания. Результат кешируется по тексту
 * и режиму транскрипции; частицы скрываются, окончания приклеиваются.
 */
export async function analyzePhraseBreakdown(
  value: string,
  transcription: HintTranscription = 'romaji',
): Promise<PhraseBreakdownBaseToken[]> {
  const text = value.trim()
  if (!text) return []
  const key = cacheKey(text, transcription)
  const cached = analysisCache.get(key)
  if (cached) {
    analysisCache.delete(key)
    analysisCache.set(key, cached)
    return cached
  }

  let rawTokens: AnalyzedToken[]
  try {
    rawTokens = await analyze(text)
  } catch {
    return []
  }

  const groups: AnalyzedToken[][] = []
  for (const token of rawTokens) {
    if (token.pos === '記号') continue
    const previous = groups.at(-1)
    if (previous && joinsGroup(previous, token)) {
      previous.push(token)
      continue
    }
    if (token.pos === '助詞') continue
    groups.push([token])
  }

  const result: PhraseBreakdownBaseToken[] = []
  for (const group of groups) {
    const main = mainTokenFor(group)
    const start = group[0].start
    const end = group[group.length - 1].end
    const surface = group.map((token) => token.surface).join('')
    const readingKana = normalizeReadingKana(
      group
        .map((token) => token.reading || token.surface)
        .join(''),
    )
    const readingTranscription = transcribeKana(readingKana, transcription)

    let hint
    try {
      hint = await analyzeWordHint(text, start, end, {
        transcription,
        expandFragment: false,
      })
    } catch {
      hint = { status: 'unknown' as const, surface }
    }

    const isFunctionWord =
      main.pos === '助動詞' ||
      main.pos === '助詞' ||
      main.posDetail1 === '接尾' ||
      main.posDetail1 === '非自立'

    let posKey: string | null = null
    if (hint.status === 'found') {
      const kind = hint.likelyKind ?? hint.kinds[0]
      posKey =
        kind && kind !== 'other'
          ? `pos.${kind}`
          : rawPosKey(main, false) ?? 'pos.other'
    } else if (hint.status === 'kanji') {
      posKey = rawPosKey(main, true)
    } else {
      posKey = rawPosKey(main, false)
    }

    const foundLemma = hint.status === 'found' ? hint.lemma : ''
    const isSuruVerbGroup =
      group.some(isSuruVerb) &&
      hint.status === 'found' &&
      hint.likelyKind === 'verb'
    const suruLemma = `${main.base || main.surface}する`
    const lemma = isSuruVerbGroup
      ? foundLemma.endsWith('する')
        ? foundLemma
        : suruLemma
      : hint.status === 'found'
        ? foundLemma
        : main.base || surface
    const canCreate = !isFunctionWord
    let proposal: TextCardProposal | undefined
    if (canCreate) {
      if (isSuruVerbGroup) {
        const suruKana = `${normalizeReadingKana(
          main.reading || main.surface,
        )}する`
        proposal = {
          surface,
          front: lemma,
          template: 'verb',
          kanaForm: suruKana,
          reading: transcribeKana(suruKana, transcription),
        }
      } else if (hint.status === 'found' || hint.status === 'kanji') {
        proposal = proposalFromHint(hint)
      } else {
        const singleKanji = isSingleKanji(surface)
        proposal = {
          surface,
          front: surface,
          template: singleKanji ? 'kanji' : 'word',
          ...(!singleKanji && readingKana ? { kanaForm: readingKana } : {}),
          reading: readingTranscription,
        }
      }
    }

    result.push({
      id: `${start}-${end}`,
      start,
      end,
      surface,
      lemma,
      readingKana,
      readingTranscription,
      posKey,
      canCreate,
      ...(proposal ? { proposal } : {}),
    })
  }

  remember(key, result)
  return result
}

/**
 * Разбор фразы вместе со статусом карточек: для каждого слова ищется
 * существующая карточка по формам и лемме. Предпочтение — своей колоде.
 */
export async function buildPhraseBreakdown(
  text: string,
  cards: Card[],
  options: PhraseBreakdownOptions = {},
): Promise<PhraseBreakdownToken[]> {
  const transcription = options.transcription ?? 'romaji'
  const base = await analyzePhraseBreakdown(text, transcription)
  if (base.length === 0) return []

  const candidateCards = cards.filter(
    (card) =>
      card.id !== options.excludeCardId &&
      (isWordLikeTemplate(card.template) || card.template === 'kanji'),
  )

  return Promise.all(
    base.map(async (token) => {
      if (!token.proposal) return { ...token, card: null }
      let matches: Card[] = []
      try {
        matches = await findDuplicateCards(candidateCards, token.proposal.front, {
          kanaForm: token.proposal.kanaForm,
          kanjiForm:
            token.proposal.template === 'kanji'
              ? token.proposal.front
              : undefined,
          template: token.proposal.template,
        })
      } catch {
        matches = []
      }
      const preferred = options.preferredDeckId
        ? matches.find((card) => card.deckId === options.preferredDeckId)
        : undefined
      const card =
        preferred ??
        [...matches].sort((a, b) => a.createdAt - b.createdAt)[0] ??
        null
      return { ...token, card }
    }),
  )
}
