import { isSingleKanji } from '../card-text'
import { detectKanaScript } from '../kana-script'
import { analyze, type AnalyzedToken } from './analyzer'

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

function wordKind(token: AnalyzedToken): WordKind {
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
 * Подходящий шаблон по написанию: одна кана — «Кана», один кандзи —
 * «Кандзи», всё остальное — «Слово».
 */
function suggestedByScript(word: string): SuggestedTemplate {
  if (isSingleKanji(word)) return 'kanji'
  const script = detectKanaScript(word)
  if (script === 'hiragana' || script === 'katakana') return 'kana'
  return 'word'
}

function suggestFor(
  kind: WordKind,
  template: 'verb' | 'adjective',
  word: string,
): TemplateMismatch | null {
  if (template === 'verb') {
    if (kind === 'verb') return null
    if (kind === 'adjective' || kind === 'naAdjective') {
      return { reason: 'partOfSpeech', kind, suggested: 'adjective' }
    }
  } else {
    if (kind === 'adjective' || kind === 'naAdjective') return null
    if (kind === 'verb') {
      return { reason: 'partOfSpeech', kind, suggested: 'verb' }
    }
  }

  return {
    reason: 'partOfSpeech',
    kind,
    suggested: suggestedByScript(word),
  }
}

/**
 * Проверяет, подходит ли слово к шаблону.
 * Фразы и неизвестные слова не трогаем: для них нет надёжной части речи.
 */
export async function detectTemplateMismatch(
  word: string,
  template: 'verb' | 'adjective' | 'kanji',
): Promise<TemplateMismatch | null> {
  const value = word.trim()
  if (!value) return null

  if (template === 'kanji') {
    if (isSingleKanji(value)) return null
    return { reason: 'kanjiCount', suggested: 'word' }
  }

  const tokens = await analyze(value)
  if (!tokens.length) return null

  const [first, second, ...rest] = tokens
  if (!first.known) return null

  // 勉強します: существительное + する — это глагол, а не существительное.
  if (
    first.pos === '名詞' &&
    second &&
    isSuruVerb(second) &&
    rest.every(isTrailingToken)
  ) {
    return suggestFor('verb', template, value)
  }

  const kind = wordKind(first)
  if (!tokens.slice(1).every(isTrailingToken)) return null

  return suggestFor(kind, template, value)
}
