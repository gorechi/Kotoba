import { normalizeReadingKana } from './kanji-readings'
import { tokenizeText } from './analysis/text-tokens'

/**
 * Собирает чтение фразы из чтений токенов.
 * Пробелы и знаки препинания в чтение не входят.
 */
export async function phraseReadingKana(value: string): Promise<string> {
  const text = value.trim()
  if (!text) return ''
  const tokens = await tokenizeText(text)
  const raw = tokens
    .filter((token) => token.kind !== 'space' && token.kind !== 'punctuation')
    .map((token) => token.reading || token.surface)
    .join('')
  return normalizeReadingKana(raw)
}
