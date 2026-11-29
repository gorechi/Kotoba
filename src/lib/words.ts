export interface TextWord {
  text: string
  start: number
  end: number
  wordLike: boolean
}

let segmenter: Intl.Segmenter | null | undefined

/**
 * Встроенный сегментатор Chromium и Node разбивает японский на слова
 * по словарю ICU. Это не эвристика по пробелам: ICU знает слова языка.
 */
function getSegmenter(): Intl.Segmenter | null {
  if (segmenter === undefined) {
    segmenter =
      typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter('ja', { granularity: 'word' })
        : null
  }
  return segmenter
}

/** Запасной вариант, если Intl.Segmenter недоступен: хотя бы не режем иероглифы. */
const FALLBACK_WORD =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]+|[^\s]+/gu
const JAPANESE_LETTER = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/u

/** Разбивает текст на слова с абсолютными смещениями. */
export function splitWords(text: string): TextWord[] {
  if (!text) return []
  const active = getSegmenter()

  if (!active) {
    return [...text.matchAll(FALLBACK_WORD)].map((match) => {
      const start = match.index ?? 0
      return {
        text: match[0],
        start,
        end: start + match[0].length,
        wordLike: JAPANESE_LETTER.test(match[0]),
      }
    })
  }

  return [...active.segment(text)].map((part) => ({
    text: part.segment,
    start: part.index,
    end: part.index + part.segment.length,
    wordLike: Boolean(part.isWordLike),
  }))
}

/** Позиции, где начинается слово, плюс конец текста. */
export function wordBoundaries(text: string): Set<number> | null {
  const active = getSegmenter()
  if (!active) return null
  const boundaries = new Set<number>()
  for (const part of active.segment(text)) boundaries.add(part.index)
  boundaries.add(text.length)
  return boundaries
}
