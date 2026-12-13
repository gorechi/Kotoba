import type { TextDocument } from '../types'

/** Приводит строку к виду, по которому ищет глобальный поиск. */
export function normalizeSearchText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim()
}

/**
 * Всё, по чему ищется текст: заголовок, источник, история и тело.
 * Поле поиска в библиотеке не ищет по служебным полям вроде id.
 */
export function textSearchText(
  text: TextDocument,
  storyTitle = '',
): string {
  return normalizeSearchText(
    `${text.title} ${text.source ?? ''} ${storyTitle} ${text.body}`,
  )
}

export function textMatchesQuery(
  text: TextDocument,
  query: string,
  storyTitle = '',
): boolean {
  const search = normalizeSearchText(query)
  if (!search) return false
  return textSearchText(text, storyTitle).includes(search)
}

/** Фрагмент текста вокруг первого совпадения, чтобы результат был узнаваемым. */
export function textSearchSnippet(text: TextDocument, query: string): string {
  const search = normalizeSearchText(query)
  const body = text.body.replace(/\s+/g, ' ').trim()
  const index = search ? body.toLowerCase().indexOf(search) : -1
  if (index < 0) {
    return body.length > 180 ? `${body.slice(0, 180)}…` : body
  }
  const start = Math.max(0, index - 60)
  const end = Math.min(body.length, index + search.length + 120)
  return `${start > 0 ? '…' : ''}${body.slice(start, end)}${
    end < body.length ? '…' : ''
  }`
}
