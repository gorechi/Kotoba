import { isSingleKanji } from '../card-text'
import { detectKanaScript } from '../kana-script'
import { analyze, type AnalyzedToken } from './analyzer'
import {
  lookupDictionaryWord,
  type DictionaryLookup,
} from './pos-dictionary'

/** Часть речи, важная для выбора шаблона карточки. */
export type WordKind =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'naAdjective'
  | 'adverb'
  | 'other'

export type SuggestedTemplate =
  | 'kana'
  | 'kanji'
  | 'word'
  | 'verb'
  | 'adjective'

/** Результат проверки шаблона. */
export type TemplateCheck =
  | {
      status: 'ok'
      exact: boolean
      /** Заполнено только для точного словарного совпадения. */
      entry?: DictionaryLookup
    }
  | { status: 'unknown' }
  | { status: 'ambiguous'; kinds: WordKind[] }
  | {
      status: 'mismatch'
      kind: WordKind
      kinds: WordKind[]
      suggested: SuggestedTemplate
    }
  | {
      status: 'suggestion'
      kind: WordKind
      suggested: 'verb' | 'adjective'
    }
  | { status: 'kanjiCount'; suggested: 'word' }

/** Старый формат для тестов и совместимости. */
export type TemplateMismatch =
  | {
      reason: 'partOfSpeech'
      kind: WordKind
      suggested: SuggestedTemplate
    }
  | {
      reason: 'kanjiCount'
      suggested: 'word'
    }

export function kindForToken(token: AnalyzedToken): WordKind {
  if (token.pos === '動詞' && token.posDetail1 === '自立') return 'verb'
  if (token.pos === '形容詞' && token.posDetail1 === '自立') return 'adjective'
  if (token.pos === '名詞') {
    if (token.posDetail1 === '形容動詞語幹') return 'naAdjective'
    if (token.posDetail1 === '非自立' || token.posDetail1 === '接尾') {
      return 'other'
    }
    return 'noun'
  }
  if (token.pos === '副詞') return 'adverb'
  return 'other'
}

function forcedKindForToken(token: AnalyzedToken): WordKind | undefined {
  const kind = kindForToken(token)
  if (
    kind === 'noun' ||
    kind === 'verb' ||
    kind === 'adjective' ||
    kind === 'naAdjective'
  ) {
    return kind
  }
  return undefined
}

/** Хвост слова: окончания, частицы, вспомогательные глаголы, пунктуация. */
function isTrailingToken(token: AnalyzedToken): boolean {
  if (
    token.pos === '助動詞' ||
    token.pos === '助詞' ||
    token.pos === '記号'
  ) {
    return true
  }
  if (token.pos === '動詞' || token.pos === '形容詞') {
    return token.posDetail1 === '非自立' || token.posDetail1 === '接尾'
  }
  return false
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
 * Убирает «другое» из списка, если есть более точная часть речи.
 * Например, у 青 есть существительное и редкий префикс; для выбора шаблона
 * важнее существительное.
 */
export function normalizeKinds(kinds: WordKind[]): WordKind[] {
  const specific = [...new Set(kinds.filter((kind) => kind !== 'other'))]
  return specific.length > 0 ? specific : ['other']
}

/**
 * Подходящий шаблон по написанию: одна кана — «Кана», один кандзи —
 * «Кандзи», всё остальное — «Слово».
 */
function suggestedByScript(word: string): SuggestedTemplate {
  if (isSingleKanji(word)) return 'kanji'
  const script = detectKanaScript(word)
  if (script === 'hiragana' || script === 'katakana') return 'kana'
  return 'word'
}

function suggestedForKind(
  kind: WordKind,
  word: string,
): SuggestedTemplate {
  if (kind === 'verb') return 'verb'
  if (kind === 'adjective' || kind === 'naAdjective') return 'adjective'
  return suggestedByScript(word)
}

interface DictionaryFormLookup {
  entry: DictionaryLookup
  exact: boolean
  /** Словарная форма, по которой нашлась статья. */
  base: string
  /** Часть речи самой введённой формы, если это спрягаемая форма. */
  forcedKind?: WordKind
}

/**
 * Ищет слово в словаре. Сначала точное написание или чтение, затем —
 * базовая форма через kuromoji. Части речи из kuromoji напрямую не берём:
 * они ошибаются на словах вроде くもり и うららか.
 */
export async function lookupDictionaryForm(
  value: string,
): Promise<DictionaryFormLookup | null> {
  try {
    const exact = await lookupDictionaryWord(value)
    if (exact) return { entry: exact, exact: true, base: value }

    const tokens = await analyze(value)
    if (!tokens.length) return null

    const [first, second, ...rest] = tokens
    if (!first.known) return null

    const candidates: string[] = []
    let forcedKind: WordKind | undefined

    // 勉強します: существительное + する — это глагольная форма.
    if (
      first.pos === '名詞' &&
      second &&
      isSuruVerb(second) &&
      rest.every(isTrailingToken)
    ) {
      candidates.push(`${first.surface}${second.base}`)
      candidates.push(first.surface)
      forcedKind = 'verb'
    }

    // 食べた, 美しかった, 食べさせられた: базовая форма после спряжения.
    const firstKind = kindForToken(first)
    if (
      (firstKind === 'verb' || firstKind === 'adjective') &&
      first.conjugatedForm !== '基本形' &&
      tokens.slice(1).every(isTrailingToken)
    ) {
      candidates.push(first.base)
      forcedKind = firstKind
    }

    // 赤だった, 静かだった: слово + связка.
    if (
      tokens.slice(1).every((token) => token.pos === '助動詞')
    ) {
      const kind = forcedKindForToken(first)
      if (
        kind === 'noun' ||
        kind === 'naAdjective'
      ) {
        candidates.push(first.base)
        forcedKind = kind
      }
    }

    for (const candidate of new Set(candidates)) {
      const clean = candidate.trim()
      if (!clean || clean === value) continue
      const found = await lookupDictionaryWord(clean)
      if (found) return { entry: found, exact: false, base: clean, forcedKind }
    }

    return null
  } catch {
    return null
  }
}

/**
 * Проверяет, подходит ли слово к шаблону.
 *
 * Словарь — основной источник истины. Kuromoji используется только для
 * восстановления базовой формы. Если слова нет или у него несколько частей
 * речи, приложение не утверждает одну часть речи.
 */
export async function detectTemplateCheck(
  word: string,
  template: 'word' | 'verb' | 'adjective' | 'kanji',
): Promise<TemplateCheck> {
  const value = word.trim()
  if (!value) return { status: 'ok', exact: true }

  if (template === 'kanji') {
    if (isSingleKanji(value)) return { status: 'ok', exact: true }
    return { status: 'kanjiCount', suggested: 'word' }
  }

  if (template === 'word') {
    const found = await lookupDictionaryForm(value)
    if (!found) return { status: 'ok', exact: false }
    const kinds = normalizeKinds(
      found.forcedKind ? [found.forcedKind] : found.entry.kinds,
    )
    if (kinds.length === 1) {
      const kind = kinds[0]
      if (kind === 'verb') {
        return { status: 'suggestion', kind, suggested: 'verb' }
      }
      if (kind === 'adjective' || kind === 'naAdjective') {
        return { status: 'suggestion', kind, suggested: 'adjective' }
      }
    }
    return { status: 'ok', exact: false }
  }

  const found = await lookupDictionaryForm(value)
  if (!found) return { status: 'unknown' }

  const kinds = normalizeKinds(
    found.forcedKind ? [found.forcedKind] : found.entry.kinds,
  )

  const accepted =
    template === 'verb'
      ? kinds.includes('verb')
      : kinds.includes('adjective') || kinds.includes('naAdjective')

  if (accepted) {
    return {
      status: 'ok',
      exact: found.exact,
      entry: found.exact ? found.entry : undefined,
    }
  }

  if (kinds.length === 1) {
    const kind = kinds[0]
    return {
      status: 'mismatch',
      kind,
      kinds,
      suggested: suggestedForKind(kind, value),
    }
  }

  return { status: 'ambiguous', kinds }
}

/**
 * Старая функция для тестов и совместимости: возвращает только
 * однозначное несоответствие шаблона.
 */
export async function detectTemplateMismatch(
  word: string,
  template: 'verb' | 'adjective' | 'kanji',
): Promise<TemplateMismatch | null> {
  const check = await detectTemplateCheck(word, template)
  if (check.status === 'mismatch') {
    return {
      reason: 'partOfSpeech',
      kind: check.kind,
      suggested: check.suggested,
    }
  }
  if (check.status === 'kanjiCount') {
    return { reason: 'kanjiCount', suggested: check.suggested }
  }
  return null
}
