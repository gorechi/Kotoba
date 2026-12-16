import { analyze, type AnalyzedToken } from './analysis/analyzer'
import { normalizeReadingKana } from './kanji-readings'

/**
 * Служебные части, которые пишутся слитно с предыдущим словом:
 * окончания глаголов и прилагательных, суффиксы и соединительная て.
 */
function attachesToPrevious(
  previous: AnalyzedToken | null,
  token: AnalyzedToken,
): boolean {
  if (!previous) return true
  if (token.pos === '助動詞') {
    return (
      previous.pos === '動詞' ||
      previous.pos === '形容詞' ||
      previous.pos === '助動詞'
    )
  }
  if (token.posDetail1 === '接尾') return true
  if (token.pos === '助詞' && token.posDetail1 === '接続助詞') {
    return previous.pos === '動詞' || previous.pos === '形容詞'
  }
  return false
}

/**
 * Собирает чтение фразы по токенам.
 * Слова разделяются пробелами, чтобы длинная фраза читалась;
 * знаки препинания в чтение не входят.
 */
export async function phraseReadingKana(value: string): Promise<string> {
  const text = value.trim()
  if (!text) return ''
  const tokens = await analyze(text)
  const parts: string[] = []
  let previous: AnalyzedToken | null = null
  for (const token of tokens) {
    if (token.pos === '記号') continue
    const kana = normalizeReadingKana(token.reading || token.surface)
    if (!kana) continue
    if (parts.length > 0 && !attachesToPrevious(previous, token)) {
      parts.push(' ')
    }
    parts.push(kana)
    previous = token
  }
  return parts.join('')
}
