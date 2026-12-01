import type { CardTemplate } from '../types'

const KANA_ONLY = /^[\u3041-\u3096\u309d-\u309f\u30a1-\u30fa\u30fc-\u30ff]+$/
const SINGLE_KANA = /^[\u3041-\u3096\u309d-\u309f\u30a1-\u30fa\u30fc-\u30ff]$/
const KANJI = /^\p{Script=Han}$/u

/**
 * Определяет шаблон будущей карточки по выделенному тексту.
 * Поддерживаются чистая кана и ровно один кандзи.
 */
export function classifyCardText(text: string): CardTemplate | null {
  const value = text.trim()
  if (!value) return null
  if (SINGLE_KANA.test(value)) return 'kana'
  if (KANA_ONLY.test(value)) return 'word'
  const characters = [...value]
  if (characters.length === 1 && KANJI.test(characters[0])) return 'kanji'
  return null
}
