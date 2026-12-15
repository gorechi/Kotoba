import { splitWords } from '../words'
import { analyze, type AnalyzedToken } from './analyzer'

/** Меняется при изменении правил группировки или структуры токена. */
export const TEXT_TOKENIZER_VERSION = 1

/** Начиная с этой длины текст разбирается в Web Worker. */
export const TOKENIZE_WORKER_THRESHOLD = 2000

const CACHE_LIMIT = 64
const MAX_CACHED_TEXT_LENGTH = 100_000

export type TextTokenKind =
  | 'word'
  | 'particle'
  | 'auxiliary'
  | 'punctuation'
  | 'space'

export interface TextToken {
  surface: string
  /** Словарная форма; только у известных слов. */
  base?: string
  reading?: string
  pos?: string
  start: number
  end: number
  kind: TextTokenKind
  known: boolean
}

interface Segment {
  surface: string
  start: number
  end: number
  token?: AnalyzedToken
}

const WORD_CHARACTER = /[\p{L}\p{N}]/u
const WHITESPACE = /^\s+$/u

function isPunctuation(token: AnalyzedToken): boolean {
  return token.pos === '記号'
}

function isSpace(token: AnalyzedToken): boolean {
  return token.pos === '記号' && token.posDetail1 === '空白'
}

function isParticle(token: AnalyzedToken): boolean {
  return token.pos === '助詞'
}

function isPrefix(token: AnalyzedToken): boolean {
  return token.pos === '接頭詞'
}

/** Частицы, которые входят в форму слова, а не начинают новую часть фразы. */
const INFLECTION_PARTICLES = new Set(['て', 'で', 'ば', 'ながら', 'たり', 'だり'])

function isAttachableParticle(token: AnalyzedToken): boolean {
  if (token.pos !== '助詞' || !INFLECTION_PARTICLES.has(token.surface)) {
    return false
  }
  return (
    token.posDetail1 === '接続助詞' || token.posDetail1 === '並立助詞'
  )
}

function isDependentNoun(token: AnalyzedToken): boolean {
  return token.pos === '名詞' && token.posDetail1 === '非自立'
}

function isAttachableSuffix(token: AnalyzedToken): boolean {
  if (token.pos === '名詞') return token.posDetail1 === '接尾'
  if (token.pos !== '動詞' && token.pos !== '形容詞') return false
  return token.posDetail1 === '非自立' || token.posDetail1 === '接尾'
}

function isAuxiliaryToken(token: AnalyzedToken): boolean {
  return (
    token.pos === '助動詞' ||
    isAttachableSuffix(token) ||
    isAttachableParticle(token)
  )
}

function isAttachable(token: AnalyzedToken): boolean {
  if (token.pos === '助動詞') return token.surface !== 'で'
  return isAttachableParticle(token) || isAttachableSuffix(token)
}

function isSuruVerb(token: AnalyzedToken): boolean {
  return (
    token.known &&
    token.pos === '動詞' &&
    token.posDetail1 === '自立' &&
    token.base === 'する'
  )
}

function gapKind(surface: string): TextTokenKind {
  if (WHITESPACE.test(surface)) return 'space'
  if (WORD_CHARACTER.test(surface)) return 'word'
  return 'punctuation'
}

/**
 * Приводит токены анализатора к непрерывному покрытию исходного текста.
 * Если анализатор что-то пропустил, пропуск остаётся видимым и кликабельным
 * для букв/цифр и некликабельным для пунктуации и пробелов.
 */
function toSegments(text: string, analyzed: AnalyzedToken[]): Segment[] {
  const segments: Segment[] = []
  let cursor = 0

  const pushGap = (start: number, end: number) => {
    if (end <= start) return
    segments.push({ surface: text.slice(start, end), start, end })
  }

  for (const token of analyzed) {
    const start = Math.max(cursor, Math.min(text.length, token.start))
    const end = Math.max(start, Math.min(text.length, token.end))
    if (start > cursor) pushGap(cursor, start)
    if (end > start) {
      segments.push({
        surface: text.slice(start, end),
        start,
        end,
        token,
      })
    }
    cursor = Math.max(cursor, token.end)
  }
  if (cursor < text.length) pushGap(cursor, text.length)
  return segments
}

function baseToken(
  segment: Segment,
  kind: TextTokenKind,
  extra: { known?: boolean; base?: string; reading?: string; pos?: string } = {},
): TextToken {
  const token = segment.token
  const interactive = kind !== 'punctuation' && kind !== 'space'
  const known = extra.known ?? Boolean(token?.known)
  const base =
    extra.base ?? (token && token.known && token.base !== '*' ? token.base : '')
  const reading = extra.reading ?? (token?.reading || '')
  const pos = extra.pos ?? (known && interactive ? token?.pos : undefined)
  return {
    surface: segment.surface,
    start: segment.start,
    end: segment.end,
    kind,
    known: interactive && known,
    ...(base && interactive ? { base } : {}),
    ...(reading && interactive ? { reading } : {}),
    ...(pos && interactive ? { pos } : {}),
  }
}

function standaloneToken(segment: Segment): TextToken {
  if (!segment.token) return baseToken(segment, gapKind(segment.surface))
  const token = segment.token
  if (isSpace(token)) return baseToken(segment, 'space')
  if (isPunctuation(token)) return baseToken(segment, 'punctuation')
  if (isParticle(token)) return baseToken(segment, 'particle')
  if (
    isPrefix(token) ||
    isAuxiliaryToken(token) ||
    isDependentNoun(token)
  ) {
    return baseToken(segment, 'auxiliary')
  }
  return baseToken(segment, 'word')
}

function groupReading(parts: Segment[]): string {
  if (parts.some((part) => !part.token?.reading)) return ''
  return parts.map((part) => part.token?.reading ?? '').join('')
}

function buildWordToken(parts: Segment[]): TextToken {
  const first = parts[0]
  const last = parts.at(-1) ?? first
  const main =
    parts.find((part) => part.token && !isPrefix(part.token))?.token ??
    first.token
  const prefix = first.token && isPrefix(first.token) ? first : null
  const suru = parts
    .slice(1)
    .map((part) => part.token)
    .find(
      (token): token is AnalyzedToken =>
        token !== undefined && isSuruVerb(token),
    )
  const mainIndex = main
    ? parts.findIndex((part) => part.token === main)
    : -1
  const mainIsSuruBase =
    Boolean(suru) &&
    Boolean(main) &&
    main?.pos === '名詞' &&
    main.posDetail1 === 'サ変接続' &&
    mainIndex >= 0 &&
    parts.findIndex((part) => suru && part.token === suru) === mainIndex + 1

  const known = Boolean(main?.known)
  const surface = parts.map((part) => part.surface).join('')
  const base = mainIsSuruBase && main && suru
    ? `${main.base}${suru.base}`
    : prefix
      ? surface
      : known && main && main.base !== '*'
        ? main.base
        : ''
  const reading = known ? groupReading(parts) : ''
  const pos = mainIsSuruBase && suru ? suru.pos : known ? main?.pos : undefined

  return {
    surface,
    start: first.start,
    end: last.end,
    kind: 'word',
    known,
    ...(known && base ? { base } : {}),
    ...(known && reading ? { reading } : {}),
    ...(known && pos ? { pos } : {}),
  }
}

function buildGroup(segments: Segment[], start: number): {
  token: TextToken
  next: number
} {
  const first = segments[start]
  if (!first.token) {
    return {
      token: standaloneToken(first),
      next: start + 1,
    }
  }

  if (isSpace(first.token)) {
    return { token: standaloneToken(first), next: start + 1 }
  }
  if (isPunctuation(first.token)) {
    return { token: standaloneToken(first), next: start + 1 }
  }
  if (isParticle(first.token)) {
    return { token: standaloneToken(first), next: start + 1 }
  }
  if (
    isAuxiliaryToken(first.token) ||
    isDependentNoun(first.token)
  ) {
    return { token: standaloneToken(first), next: start + 1 }
  }

  const parts: Segment[] = []
  let index = start

  if (isPrefix(first.token)) {
    const nextSegment = segments[index + 1]
    if (
      nextSegment?.token &&
      !isSpace(nextSegment.token) &&
      !isPunctuation(nextSegment.token) &&
      !isParticle(nextSegment.token) &&
      !isAuxiliaryToken(nextSegment.token) &&
      !isDependentNoun(nextSegment.token) &&
      !isPrefix(nextSegment.token)
    ) {
      parts.push(first, nextSegment)
      index += 2
    } else {
      return { token: standaloneToken(first), next: start + 1 }
    }
  } else {
    parts.push(first)
    index += 1
  }

  const main = parts.at(-1)?.token
  let suruAttached = false
  while (index < segments.length) {
    const next = segments[index]
    const token = next.token
    if (!token || isSpace(token) || isPunctuation(token)) break
    if (isSuruVerb(token) && !suruAttached) {
      if (
        main?.pos === '名詞' &&
        main.posDetail1 === 'サ変接続'
      ) {
        parts.push(next)
        suruAttached = true
        index += 1
        continue
      }
      break
    }
    if (!isAttachable(token)) break
    parts.push(next)
    index += 1
  }

  return { token: buildWordToken(parts), next: index }
}

/** Собирает кликабельные и служебные токены из разбора анализатора. */
export function buildTextTokens(
  analyzed: AnalyzedToken[],
  text: string,
): TextToken[] {
  if (!text) return []
  const segments = toSegments(text, analyzed)
  const tokens: TextToken[] = []
  let index = 0
  while (index < segments.length) {
    const group = buildGroup(segments, index)
    tokens.push(group.token)
    index = Math.max(index + 1, group.next)
  }
  return tokens
}

/** Запасная нарезка, если анализатор недоступен. */
export function fallbackTextTokens(text: string): TextToken[] {
  if (!text) return []
  const tokens: TextToken[] = []
  let cursor = 0
  const pushGap = (start: number, end: number) => {
    if (end <= start) return
    const surface = text.slice(start, end)
    tokens.push({
      surface,
      start,
      end,
      kind: gapKind(surface),
      known: false,
    })
  }
  for (const word of splitWords(text)) {
    if (word.start > cursor) pushGap(cursor, word.start)
    const start = Math.max(cursor, word.start)
    if (word.end > start) {
      const surface = text.slice(start, word.end)
      const kind: TextTokenKind = word.wordLike
        ? 'word'
        : WHITESPACE.test(surface)
          ? 'space'
          : 'punctuation'
      tokens.push({
        surface,
        start,
        end: word.end,
        kind,
        known: false,
      })
      cursor = word.end
    }
  }
  if (cursor < text.length) pushGap(cursor, text.length)
  return tokens
}

const tokenCache = new Map<string, TextToken[]>()

function cacheKey(text: string): string {
  return `${TEXT_TOKENIZER_VERSION}\u0000${text}`
}

function peekCache(text: string): TextToken[] | undefined {
  const key = cacheKey(text)
  const found = tokenCache.get(key)
  if (!found) return undefined
  tokenCache.delete(key)
  tokenCache.set(key, found)
  return found
}

function remember(text: string, tokens: TextToken[]): void {
  if (text.length > MAX_CACHED_TEXT_LENGTH) return
  const key = cacheKey(text)
  if (tokenCache.has(key)) tokenCache.delete(key)
  tokenCache.set(key, tokens)
  while (tokenCache.size > CACHE_LIMIT) {
    const oldest = tokenCache.keys().next().value
    if (oldest === undefined) break
    tokenCache.delete(oldest)
  }
}

/** Возвращает готовый результат из кэша синхронно, чтобы не мигать разметкой. */
export function peekCachedTextTokens(text: string): TextToken[] | undefined {
  return peekCache(text)
}

interface WorkerRequest {
  id: number
  text: string
}

interface WorkerResponse {
  id: number
  tokens?: TextToken[]
  error?: string
}

let worker: Worker | null = null
let workerUnavailable = false
let nextRequestId = 1
const pending = new Map<
  number,
  { resolve: (tokens: TextToken[]) => void; reject: (error: Error) => void }
>()

function failPending(error: Error): void {
  for (const request of pending.values()) request.reject(error)
  pending.clear()
}

function getWorker(): Worker | null {
  if (workerUnavailable || typeof Worker === 'undefined') return null
  if (worker) return worker
  try {
    const created = new Worker(
      new URL('./tokenize.worker.ts', import.meta.url),
      { type: 'module' },
    )
    created.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data
      const request = pending.get(response.id)
      if (!request) return
      pending.delete(response.id)
      if (response.error || !response.tokens) {
        request.reject(new Error(response.error ?? 'Tokenizer worker failed'))
      } else {
        request.resolve(response.tokens)
      }
    }
    created.onerror = () => {
      failPending(new Error('Tokenizer worker failed'))
      created.terminate()
      if (worker === created) worker = null
      workerUnavailable = true
    }
    worker = created
    return created
  } catch {
    workerUnavailable = true
    return null
  }
}

function tokenizeInWorker(active: Worker, text: string): Promise<TextToken[]> {
  return new Promise((resolve, reject) => {
    const id = nextRequestId
    nextRequestId += 1
    pending.set(id, { resolve, reject })
    active.postMessage({ id, text } satisfies WorkerRequest)
  })
}

async function tokenizeMainThread(text: string): Promise<TextToken[]> {
  const analyzed = await analyze(text)
  return buildTextTokens(analyzed, text)
}

/**
 * Разбивает текст на нормализованные слова с кэшем по тексту и версии.
 * Длинные тексты уходят в Web Worker, если он доступен.
 */
export async function tokenizeText(text: string): Promise<TextToken[]> {
  if (!text) return []
  const cached = peekCache(text)
  if (cached) return cached

  let tokens: TextToken[]
  try {
    if (text.length >= TOKENIZE_WORKER_THRESHOLD) {
      const active = getWorker()
      if (active) {
        try {
          tokens = await tokenizeInWorker(active, text)
        } catch {
          tokens = await tokenizeMainThread(text)
        }
      } else {
        tokens = await tokenizeMainThread(text)
      }
    } else {
      tokens = await tokenizeMainThread(text)
    }
  } catch {
    tokens = fallbackTextTokens(text)
  }
  remember(text, tokens)
  return tokens
}
