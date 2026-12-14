import { toRomaji } from 'wanakana'
import { isSingleKanji } from '../card-text'
import { toCyrillic } from '../cyrillic'
import {
  kanjiReadingsFor,
  normalizeReadingKana,
} from '../kanji-readings'
import { analyze, type AnalyzedToken } from './analyzer'
import type {
  DictionaryAdjectiveClass,
  DictionaryVerbClass,
  DictionaryWordKind,
} from './pos-dictionary-format'
import { lookupDictionaryWord } from './pos-dictionary'
import {
  kindForToken,
  lookupDictionaryForm,
  normalizeKinds,
} from './template-match'

export type HintTranscription = 'romaji' | 'cyrillic'

export interface WordHintReading {
  kana: string
  transcription: string
}

export type WordHint =
  | {
      status: 'found'
      surface: string
      lemma: string
      formReading?: WordHintReading
      lemmaReading?: WordHintReading
      kinds: DictionaryWordKind[]
      likelyKind?: DictionaryWordKind
      verbClass?: DictionaryVerbClass | null
      adjectiveClass?: DictionaryAdjectiveClass | null
      formLabelKey?: string
      conjugatedForm?: string
    }
  | {
      status: 'kanji'
      surface: string
      on: WordHintReading[]
      kun: WordHintReading[]
    }
  | {
      status: 'unknown'
      surface: string
    }

interface WordHintOptions {
  transcription?: HintTranscription
  /** Расширять выбранный фрагмент до границ словоформы по анализатору. */
  expandFragment?: boolean
}

function makeReading(
  kana: string,
  transcription: HintTranscription,
): WordHintReading | null {
  const normalized = normalizeReadingKana(kana)
  if (!normalized) return null
  const text =
    transcription === 'cyrillic'
      ? toCyrillic(normalized)
      : toRomaji(normalized).toLowerCase()
  if (!text) return null
  return { kana: normalized, transcription: text }
}

function readingsFromTokens(
  tokens: AnalyzedToken[],
  start: number,
  end: number,
  transcription: HintTranscription,
): WordHintReading | null {
  const covered = tokens.filter(
    (token) =>
      token.start < end &&
      token.end > start &&
      token.reading &&
      token.pos !== '記号',
  )
  if (!covered.length) return null
  return makeReading(
    covered.map((token) => token.reading).join(''),
    transcription,
  )
}

async function readingForText(
  text: string,
  transcription: HintTranscription,
): Promise<WordHintReading | null> {
  const tokens = await analyze(text)
  return readingsFromTokens(tokens, 0, text.length, transcription)
}

function tokenOverlap(
  token: AnalyzedToken,
  start: number,
  end: number,
): number {
  return Math.max(0, Math.min(token.end, end) - Math.max(token.start, start))
}

function mainTokenScore(
  token: AnalyzedToken,
  start: number,
  end: number,
): number {
  const kind = kindForToken(token)
  let score = tokenOverlap(token, start, end) * 8
  if (kind !== 'other') score += 60
  if (token.known) score += 25
  if (token.posDetail1 === '自立') score += 12
  if (token.posDetail1 === '接尾' || token.posDetail1 === '非自立') {
    score -= 18
  }
  return score
}

function chooseMainToken(
  tokens: AnalyzedToken[],
  start: number,
  end: number,
): AnalyzedToken | undefined {
  let best: AnalyzedToken | undefined
  let bestScore = Number.NEGATIVE_INFINITY
  for (const token of tokens) {
    if (tokenOverlap(token, start, end) <= 0) continue
    const score = mainTokenScore(token, start, end)
    if (score > bestScore) {
      best = token
      bestScore = score
    }
  }
  return best
}

function trailingTokensFor(
  tokens: AnalyzedToken[],
  main: AnalyzedToken,
  end: number,
): AnalyzedToken[] {
  return tokens.filter(
    (token) => token.start >= main.end && token.start < end,
  )
}

const INFLECTION_PARTICLES = new Set(['て', 'で', 'ば', 'ながら', 'たり', 'だり'])

function isAttachablePart(token: AnalyzedToken): boolean {
  if (token.pos === '助動詞') return token.surface !== 'で'
  if (token.pos === '助詞' && INFLECTION_PARTICLES.has(token.surface)) {
    return (
      token.posDetail1 === '接続助詞' || token.posDetail1 === '並立助詞'
    )
  }
  if (token.pos === '名詞') return token.posDetail1 === '接尾'
  return (
    (token.pos === '動詞' || token.pos === '形容詞') &&
    (token.posDetail1 === '接尾' || token.posDetail1 === '非自立')
  )
}

function isContentToken(token: AnalyzedToken): boolean {
  if (isAttachablePart(token)) return false
  const kind = kindForToken(token)
  if (kind !== 'other') return true
  return token.pos !== '助詞' && token.pos !== '助動詞' && token.pos !== '記号'
}

/**
 * Расширяет выбранный фрагмент до границ словоформы по разбору анализатора.
 * Intl.Segmenter может разрезать 食べた на 食 + べた, а подсказка должна
 * относиться ко всей словоформе.
 */
function expandFormRange(
  tokens: AnalyzedToken[],
  start: number,
  end: number,
): { start: number; end: number; first: number; last: number } | null {
  let first = -1
  let last = -1
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]
    if (token.end <= start || token.start >= end) continue
    if (first < 0) first = index
    last = index
  }
  if (first < 0) return null

  if (!tokens.slice(first, last + 1).some(isContentToken)) {
    let index = first - 1
    while (index >= 0) {
      const current = tokens[first]
      const previous = tokens[index]
      if (previous.end !== current.start || !isAttachablePart(current)) break
      first = index
      if (isContentToken(previous)) break
      index -= 1
    }
  }

  while (last + 1 < tokens.length) {
    const next = tokens[last + 1]
    const current = tokens[last]
    if (next.start !== current.end || !isAttachablePart(next)) break
    last += 1
  }

  return {
    start: tokens[first].start,
    end: tokens[last].end,
    first,
    last,
  }
}

function formLabelKeyFor(
  main: AnalyzedToken,
  trailing: AnalyzedToken[],
  kind: DictionaryWordKind | undefined,
): string | undefined {
  const form = main.conjugatedForm
  const trailingBases = trailing.map((token) => token.base)
  const auxiliaryTypes = trailing
    .filter((token) => token.pos === '助動詞')
    .map((token) => token.conjugatedType)

  if (kind === 'verb' || kind === 'other') {
    if (trailingBases.includes('た') || trailingBases.includes('だ')) {
      return 'verbForm.ta'
    }
    if (trailingBases.includes('ます')) return 'verbForm.masu'
    if (trailingBases.includes('ました')) return 'verbForm.mashita'
    if (trailingBases.includes('ません')) return 'verbForm.masen'
    if (trailingBases.includes('ない')) return 'verbForm.nai'
    if (trailingBases.includes('なかった')) return 'verbForm.nakatta'
    if (trailingBases.includes('て')) return 'verbForm.te'
    if (trailingBases.includes('たい')) return 'verbForm.tai'
    if (trailingBases.includes('ば')) return 'verbForm.conditional'
    if (auxiliaryTypes.some((type) => type.includes('タ'))) return 'verbForm.ta'
  }

  if (kind === 'adjective' || kind === 'naAdjective') {
    if (trailingBases.includes('た') || trailingBases.includes('だ')) {
      return 'adjectiveForm.past'
    }
    if (trailingBases.includes('ない')) return 'adjectiveForm.negative'
    if (trailingBases.includes('て')) return 'adjectiveForm.te'
  }

  if (form === '基本形' || form === '*' || !form) return undefined
  if (form === '連用タ接続') return 'verbForm.ta'
  if (form === '連用テ接続') return 'verbForm.te'
  if (form === '仮定形') return 'verbForm.conditional'
  if (form === '命令形') return 'verbForm.imperative'
  if (form === '意志推量形') return 'verbForm.volitional'
  if (form === '未然形' || form === '連用形') return 'wordHint.formChanged'
  if (form === '連体形') return 'wordHint.formAttributive'
  if (form === '終止形') return 'wordHint.formFinal'
  return undefined
}

function kanjiHint(
  surface: string,
  transcription: HintTranscription,
): WordHint {
  const readings = kanjiReadingsFor(surface)
  const on = (readings.on ?? [])
    .map((kana) => makeReading(kana, transcription))
    .filter((item): item is WordHintReading => item !== null)
  const kun = (readings.kun ?? [])
    .map((kana) => makeReading(kana, transcription))
    .filter((item): item is WordHintReading => item !== null)
  if (!on.length && !kun.length) return { status: 'unknown', surface }
  return { status: 'kanji', surface, on, kun }
}

export async function analyzeWordHint(
  sentence: string,
  start: number,
  end: number,
  options: WordHintOptions = {},
): Promise<WordHint> {
  const transcription = options.transcription ?? 'romaji'
  const safeStart = Math.max(0, Math.min(start, sentence.length))
  const safeEnd = Math.max(safeStart, Math.min(end, sentence.length))
  const raw = sentence.slice(safeStart, safeEnd)
  const surface = raw.trim()
  if (!surface) return { status: 'unknown', surface: '' }

  const trimmedStart =
    safeStart + (raw.length - raw.trimStart().length)
  const trimmedEnd = safeEnd - (raw.length - raw.trimEnd().length)

  try {
    const sentenceTokens = await analyze(sentence)
    const expanded =
      options.expandFragment === false
        ? null
        : expandFormRange(sentenceTokens, trimmedStart, trimmedEnd)

    let tokens: AnalyzedToken[]
    let activeStart: number
    let activeEnd: number
    let selectedSurface = surface

    if (expanded) {
      tokens = sentenceTokens
      activeStart = expanded.start
      activeEnd = expanded.end
      selectedSurface = sentence.slice(activeStart, activeEnd).trim()
    } else {
      tokens = await analyze(surface)
      activeStart = 0
      activeEnd = surface.length
    }

    if (isSingleKanji(selectedSurface)) {
      return kanjiHint(selectedSurface, transcription)
    }

    const overlapping = tokens.filter(
      (token) => tokenOverlap(token, activeStart, activeEnd) > 0,
    )
    const main = chooseMainToken(overlapping, activeStart, activeEnd)
    const coveredText = overlapping
      .map((token) => token.surface)
      .join('')
    const aligned = coveredText === selectedSurface

    const mainBase =
      main?.known && main.base && main.base !== '*' ? main.base : ''
    const mainKind = main ? kindForToken(main) : undefined
    const likelyFromToken =
      mainKind && mainKind !== 'other' ? mainKind : undefined

    let found = await lookupDictionaryForm(selectedSurface)
    if (!found && mainBase && mainBase !== selectedSurface && main) {
      const beforeMain = overlapping.filter(
        (token) => token.end <= main.start,
      )
      const afterMain = overlapping.filter(
        (token) => token.start >= main.end,
      )
      if (
        beforeMain.length === 0 &&
        afterMain.length > 0 &&
        afterMain.every(isAttachablePart)
      ) {
        const mainEntry = await lookupDictionaryWord(mainBase)
        if (mainEntry) {
          found = {
            entry: mainEntry,
            exact: false,
            base: mainBase,
            forcedKind:
              mainKind && mainKind !== 'other' ? mainKind : undefined,
          }
        }
      }
    }
    if (!found) return { status: 'unknown', surface: selectedSurface }
    const entry = found.entry

    let lemma = found.base
    if (mainBase && mainBase !== selectedSurface) {
      const mainEntry = await lookupDictionaryWord(mainBase)
      if (mainEntry && mainEntry.id === entry.id) lemma = mainBase
    }

    const kinds = normalizeKinds(entry.kinds)
    const forcedKind = found.forcedKind
    const likelyKind =
      forcedKind && kinds.includes(forcedKind)
        ? forcedKind
        : likelyFromToken && kinds.includes(likelyFromToken)
          ? likelyFromToken
          : undefined
    const formReading =
      (aligned
        ? readingsFromTokens(tokens, activeStart, activeEnd, transcription)
        : null) ??
      (await readingForText(selectedSurface, transcription)) ??
      (await readingForText(lemma, transcription)) ??
      undefined

    let lemmaReading: WordHintReading | undefined
    if (lemma !== selectedSurface) {
      const rawLemmaReading = await readingForText(lemma, transcription)
      if (
        rawLemmaReading &&
        rawLemmaReading.kana !== formReading?.kana
      ) {
        lemmaReading = rawLemmaReading
      }
    }

    const trailing = main
      ? trailingTokensFor(tokens, main, activeEnd)
      : []
    const formLabelKey = main
      ? formLabelKeyFor(main, trailing, likelyKind)
      : undefined

    return {
      status: 'found',
      surface: selectedSurface,
      lemma,
      formReading,
      lemmaReading,
      kinds,
      likelyKind,
      verbClass: entry.verbClass,
      adjectiveClass: entry.adjectiveClass,
      formLabelKey,
      conjugatedForm:
        main?.conjugatedForm && main.conjugatedForm !== '*'
          ? main.conjugatedForm
          : undefined,
    }
  } catch {
    return { status: 'unknown', surface }
  }
}
