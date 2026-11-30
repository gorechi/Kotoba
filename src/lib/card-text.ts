/** Тип карточки, который подходит выделенному фрагменту. */
export type CardTextKind = 'kana' | 'kanji'

const KANA_ONLY = /^[\u3041-\u3096\u309d-\u309f\u30a1-\u30fa\u30fc-\u30ff]+$/
const KANJI = /^\p{Script=Han}$/u

/**
 * Определяет тип будущей карточки по выделенному тексту.
 * Поддерживаются только чистая кана и ровно один кандзи.
 */
export function classifyCardText(text: string): CardTextKind | null {
  const value = text.trim()
  if (!value) return null
  if (KANA_ONLY.test(value)) return 'kana'
  const characters = [...value]
  if (characters.length === 1 && KANJI.test(characters[0])) return 'kanji'
  return null
}
