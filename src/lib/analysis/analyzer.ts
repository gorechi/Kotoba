import type { KuromojiToken } from 'kuromojin'

export interface AnalyzedToken {
  surface: string
  base: string
  reading: string
  pronunciation: string
  pos: string
  posDetail1: string
  posDetail2: string
  posDetail3: string
  conjugatedType: string
  conjugatedForm: string
  start: number
  end: number
  known: boolean
}

const CACHE_LIMIT = 200
const cache = new Map<string, AnalyzedToken[]>()
let tokenizerPromise: Promise<import('kuromojin').Tokenizer> | null = null

function getTokenizer() {
  if (!tokenizerPromise) {
    tokenizerPromise = import('kuromojin').then((module) => module.getTokenizer())
  }
  return tokenizerPromise
}

/**
 * Таблица «1-based индекс символа kuromojin → UTF-16-смещение».
 * Строится один раз на текст, иначе длинный текст разбирается квадратично.
 */
function codeUnitOffsets(text: string): number[] {
  const offsets = [0]
  let index = 0
  for (const character of text) {
    index += character.length
    offsets.push(index)
  }
  return offsets
}

function normalizeToken(
  token: KuromojiToken,
  offsets: number[],
): AnalyzedToken {
  const characterIndex = Math.max(0, token.word_position - 1)
  const start = offsets[characterIndex] ?? offsets.at(-1) ?? 0
  const known = token.word_type === 'KNOWN' && token.basic_form !== '*'
  return {
    surface: token.surface_form,
    base: known ? token.basic_form : token.surface_form,
    reading: token.reading && token.reading !== '*' ? token.reading : '',
    pronunciation:
      token.pronunciation && token.pronunciation !== '*'
        ? token.pronunciation
        : '',
    pos: token.pos,
    posDetail1: token.pos_detail_1,
    posDetail2: token.pos_detail_2,
    posDetail3: token.pos_detail_3,
    conjugatedType: token.conjugated_type,
    conjugatedForm: token.conjugated_form,
    start,
    end: start + token.surface_form.length,
    known,
  }
}

/** Разбирает текст на нормализованные токены. Словарь загружается лениво. */
export async function analyze(text: string): Promise<AnalyzedToken[]> {
  if (!text.trim()) return []

  const cached = cache.get(text)
  if (cached) return cached

  const tokenizer = await getTokenizer()
  const offsets = codeUnitOffsets(text)
  const tokens = tokenizer
    .tokenizeForSentence(text)
    .map((token) => normalizeToken(token, offsets))

  if (text.length <= 20_000) {
    if (cache.size >= CACHE_LIMIT) {
      const oldest = cache.keys().next().value
      if (oldest !== undefined) cache.delete(oldest)
    }
    cache.set(text, tokens)
  }

  return tokens
}

/** Один токен, если слово разбирается целиком как одна единица. */
export async function analyzeWord(word: string): Promise<AnalyzedToken | null> {
  const tokens = await analyze(word.trim())
  return tokens.length === 1 ? tokens[0] : null
}
