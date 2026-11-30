export interface TextSentence {
  start: number
  end: number
  text: string
  /** Предложение открывает новый абзац исходного текста. */
  paragraphStart: boolean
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

/** Абзацы разделяются пустой строкой; одиночный перенос — мягкий. */
const PARAGRAPH_BREAK = /\n[ \t\r]*\n+/g

function paragraphRanges(body: string): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = []
  let start = 0
  PARAGRAPH_BREAK.lastIndex = 0

  let match: RegExpExecArray | null
  while ((match = PARAGRAPH_BREAK.exec(body))) {
    if (match.index > start) ranges.push({ start, end: match.index })
    start = match.index + match[0].length
  }
  if (start < body.length) ranges.push({ start, end: body.length })
  return ranges
}

/** Делит текст на предложения, сохраняя закрывающие кавычки и скобки. */
export function splitSentences(body: string): TextSentence[] {
  const sentences: TextSentence[] = []

  for (const paragraph of paragraphRanges(body)) {
    let cursor = paragraph.start
    let firstInParagraph = true

    while (cursor < paragraph.end) {
      while (cursor < paragraph.end && /\s/.test(body[cursor])) cursor += 1
      if (cursor >= paragraph.end) break

      const start = cursor
      let index = cursor
      let ended = false

      while (index < paragraph.end) {
        const char = body[index]
        index += 1
        if (!END_PUNCTUATION.has(char)) continue
        while (
          index < paragraph.end &&
          (END_PUNCTUATION.has(body[index]) || CLOSERS.has(body[index]))
        ) {
          index += 1
        }
        ended = true
        break
      }

      let end = ended ? index : paragraph.end
      while (end > start && /\s/.test(body[end - 1])) end -= 1
      if (end > start) {
        sentences.push({
          start,
          end,
          text: body.slice(start, end),
          paragraphStart: firstInParagraph,
        })
        firstInParagraph = false
      }
      cursor = end
    }
  }

  return sentences
}
