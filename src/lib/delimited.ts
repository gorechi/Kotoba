export type Delimiter = ',' | ';' | '\t'

export type TextEncoding =
  | 'utf-8'
  | 'utf-16le'
  | 'utf-16be'
  | 'windows-1251'
  | 'shift_jis'
  | 'euc-jp'

export type DelimitedEncoding = 'auto' | TextEncoding

const DELIMITERS: Delimiter[] = [',', ';', '\t']
const ENCODING_CANDIDATES: TextEncoding[] = [
  'shift_jis',
  'euc-jp',
  'windows-1251',
]

/** Считает разделители вне кавычек в одной строке. */
function countDelimiters(line: string, delimiter: Delimiter): number {
  let count = 0
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        i += 1
      } else {
        quoted = !quoted
      }
    } else if (!quoted && char === delimiter) {
      count += 1
    }
  }
  return count
}

/**
 * Пытается определить разделитель по первым непустым строкам.
 * Поддерживает запятую, точку с запятой и табуляцию.
 */
export function detectDelimiter(text: string): Delimiter {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .slice(0, 12)

  if (!lines.length) return ','

  let best: Delimiter = ','
  let bestScore = 0

  for (const delimiter of DELIMITERS) {
    let total = 0
    let linesWithDelimiter = 0

    for (const line of lines) {
      const count = countDelimiters(line, delimiter)
      total += count
      if (count > 0) linesWithDelimiter += 1
    }

    if (total === 0) continue

    // Приоритет у разделителя, который встречается в большинстве строк.
    // При равенстве выигрывает тот, где в строке больше колонок.
    const score = linesWithDelimiter * 1000 + total
    if (score > bestScore) {
      best = delimiter
      bestScore = score
    }
  }

  return best
}

/**
 * Разбирает CSV/TSV с поддержкой кавычек, экранированных кавычек
 * и переводов строк внутри полей.
 */
export function parseDelimited(text: string, delimiter: Delimiter): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  const input = text.replace(/^\uFEFF/, '')

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]

    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          quoted = false
        }
      } else {
        field += char
      }
      continue
    }

    if (char === '"' && field === '') {
      quoted = true
    } else if (char === delimiter) {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (char === '\r') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      if (input[i + 1] === '\n') i += 1
    } else {
      field += char
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows
}

function decodeStrict(
  bytes: Uint8Array,
  encoding: TextEncoding,
): string | null {
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

/** Оценка «человечности» декодированного текста для выбора кодировки. */
function scoreDecodedText(text: string): number {
  let score = 0
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (code === 0xfeff) continue
    if (char === '\n' || char === '\r' || char === '\t') {
      score += 0.1
    } else if (code >= 0x3040 && code <= 0x30ff) {
      score += 8
    } else if (code >= 0x4e00 && code <= 0x9fff) {
      score += 4
    } else if (code >= 0x3000 && code <= 0x303f) {
      score += 4
    } else if (code >= 0xff00 && code <= 0xffef) {
      score += 2
    } else if (code >= 0x0400 && code <= 0x04ff) {
      // Кириллица оценивается словами ниже, чтобы отличить текст от мусора.
    } else if (code >= 0x20 && code <= 0x7e) {
      score += 0.15
    } else if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
      score -= 15
    } else if (code >= 0xe000 && code <= 0xf8ff) {
      score -= 10
    } else {
      score += 0.05
    }
  }
  const cyrillicRuns = text.match(/[\u0400-\u04ff]+/g) ?? []
  for (const run of cyrillicRuns) {
    const upper = [...run].filter(
      (char) => char === char.toUpperCase() && char !== char.toLowerCase(),
    ).length
    const lower = run.length - upper
    const naturalCase =
      upper === 0 || (upper === 1 && lower > 0 && /^\p{Lu}\p{Ll}+$/u.test(run))
    score += run.length * (naturalCase ? 2.5 : 0.4)
  }
  return score
}

/**
 * Определяет кодировку по BOM, строгой проверке UTF-8 и оценке
 * правдоподобности японского/кириллического текста.
 */
export function detectTextEncoding(bytes: Uint8Array): TextEncoding {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le'
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be'
  if (decodeStrict(bytes, 'utf-8') !== null) return 'utf-8'

  let best: { encoding: TextEncoding; score: number } | null = null
  for (const encoding of ENCODING_CANDIDATES) {
    const text = decodeStrict(bytes, encoding)
    if (text === null) continue
    const score = scoreDecodedText(text)
    if (!best || score > best.score) best = { encoding, score }
  }
  return best?.encoding ?? 'windows-1251'
}

export interface DecodedDelimited {
  text: string
  encoding: TextEncoding
}

/** Декодирует байты CSV/TSV выбранной или определённой автоматически кодировкой. */
export function decodeDelimitedBytes(
  bytes: Uint8Array,
  choice: DelimitedEncoding = 'auto',
): DecodedDelimited {
  const encoding = choice === 'auto' ? detectTextEncoding(bytes) : choice
  const text = new TextDecoder(encoding)
    .decode(bytes)
    .replace(/^\uFEFF/, '')
  return { text, encoding }
}

/**
 * Читает CSV/TSV в UTF-8, UTF-16, Windows-1251, Shift-JIS/CP932 или EUC-JP.
 * По умолчанию кодировка определяется автоматически.
 */
export async function readDelimitedFile(
  file: File,
  encoding: DelimitedEncoding = 'auto',
): Promise<string> {
  const buffer = await file.arrayBuffer()
  return decodeDelimitedBytes(new Uint8Array(buffer), encoding).text
}
