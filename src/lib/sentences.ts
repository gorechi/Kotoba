export interface TextSentence {
  start: number
  end: number
  text: string
}

const END_PUNCTUATION = new Set(['。', '！', '？', '!', '?'])
const CLOSERS = new Set([
  '」',
  '』',
  '）',
  ')',
  '】',
  '》',
  '〉',
  '”',
  '’',
  '"',
  "'",
  '］',
  ']',
  '｝',
  '}',
])

/** Делит текст на предложения, сохраняя закрывающие кавычки и скобки. */
export function splitSentences(body: string): TextSentence[] {
  const sentences: TextSentence[] = []
  let cursor = 0

  while (cursor < body.length) {
    while (cursor < body.length && /\s/.test(body[cursor])) cursor += 1
    if (cursor >= body.length) break

    const start = cursor
    let index = cursor
    let ended = false

    while (index < body.length) {
      const char = body[index]
      index += 1
      if (!END_PUNCTUATION.has(char)) continue
      while (
        index < body.length &&
        (END_PUNCTUATION.has(body[index]) || CLOSERS.has(body[index]))
      ) {
        index += 1
      }
      ended = true
      break
    }

    let end = ended ? index : body.length
    while (end > start && /\s/.test(body[end - 1])) end -= 1
    if (end > start) sentences.push({ start, end, text: body.slice(start, end) })
    cursor = end
  }

  return sentences
}
