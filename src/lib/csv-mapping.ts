import type { CardTemplate } from '../types'
import {
  csvFieldsForTemplate,
  type CsvImportField,
} from './csv-fields'

/**
 * Алиасы заголовков колонок CSV. Названия сравниваются после нормализации:
 * регистр, BOM, лишние пробелы, `_`/`-`, полная ширина и скобки не важны.
 */
const FIELD_ALIASES: Record<CsvImportField, string[]> = {
  front: [
    'front',
    'word',
    'expression',
    'entry',
    'headword',
    'term',
    'слово',
    'выражение',
    'кана',
    'фраза',
    'phrase',
    'palabra',
    'expresión',
    'expresion',
    'frase',
    'kana',
    'kana form',
    'kana_form',
    'kanaform',
    'kana spelling',
    'написание каной',
    '単語',
    '表現',
    '語',
    'フレーズ',
    '文',
    'かな',
    '仮名',
  ],
  reading: [
    'reading',
    'transcription',
    'pronunciation',
    'romaji',
    'furigana',
    'чтение',
    'транскрипция',
    'произношение',
    'ромадзи',
    'фуригана',
    'lectura',
    'transcripción',
    'transcripcion',
    'pronunciación',
    'pronunciacion',
    'romaji',
    '読み',
    'よみ',
    '読み方',
    '発音',
    '振り仮名',
  ],
  readings: [
    'readings',
    'readings list',
    'reading list',
    'all readings',
    'kanji readings',
    'on kun',
    'on/kun',
    'чтения',
    'список чтений',
    'чтения кандзи',
    'онные и кунные чтения',
    'lecturas',
    'lista de lecturas',
    '読み一覧',
    '読み方一覧',
    '音訓',
    '音読みと訓読み',
  ],
  readingKana: [
    'readingkana',
    'reading kana',
    'kana reading',
    'reading in kana',
    'reading',
    'kana',
    'кана',
    'かな',
    '仮名',
    'чтение каной',
    'чтение каны',
    'кана чтение',
    'чтение',
    'lectura en kana',
    'lectura kana',
    'lectura',
    '読みかな',
    'かな読み',
    'よみ',
    '読み',
    '読み方',
  ],
  readingTranscription: [
    'readingtranscription',
    'reading transcription',
    'transcription',
    'pronunciation',
    'romaji',
    'romanization',
    'транскрипция чтения',
    'транскрипция',
    'произношение',
    'ромадзи',
    'transcripción de la lectura',
    'transcripcion de la lectura',
    'transcripción',
    'transcripcion',
    'pronunciación',
    'pronunciacion',
    'ローマ字',
    '発音',
    '読みの転写',
  ],
  meaning: [
    'meaning',
    'translation',
    'definition',
    'gloss',
    'sense',
    'перевод',
    'значение',
    'толкование',
    'перевод значение',
    'traducción',
    'traduccion',
    'significado',
    'definición',
    'definicion',
    '意味',
    '訳',
    '翻訳',
    '定義',
  ],
  note: [
    'note',
    'notes',
    'comment',
    'commentary',
    'заметка',
    'заметки',
    'примечание',
    'комментарий',
    'nota',
    'notas',
    'comentario',
    'メモ',
    'ノート',
    '備考',
    '注釈',
  ],
  tags: [
    'tags',
    'tag',
    'labels',
    'label',
    'теги',
    'тег',
    'метки',
    'метка',
    'etiquetas',
    'etiqueta',
    'タグ',
    'ラベル',
  ],
  mnemonic: [
    'mnemonic',
    'mnemonics',
    'association',
    'story',
    'мнемоника',
    'ассоциация',
    'ассоциации',
    'история',
    'mnemotecnia',
    'mnemónico',
    'mnemonico',
    'asociación',
    'asociacion',
    '語呂合わせ',
    '覚え方',
    '連想',
  ],
  kanjiForm: [
    'kanjiform',
    'kanji form',
    'kanji spelling',
    'kanji writing',
    'kanji',
    'написание кандзи',
    'кандзи',
    'запись кандзи',
    'escritura en kanji',
    'forma kanji',
    'escritura kanji',
    '漢字表記',
    '漢字',
  ],
  literal: [
    'literal',
    'literal translation',
    'literal meaning',
    'дословный перевод',
    'дословно',
    'дословный',
    'traducción literal',
    'traduccion literal',
    '直訳',
  ],
  situation: [
    'situation',
    'context',
    'scene',
    'usage',
    'ситуация',
    'контекст',
    'сцена',
    'употребление',
    'situación',
    'situacion',
    'contexto',
    'escena',
    '場面',
    '状況',
    'シーン',
    '文脈',
  ],
  expectedResponse: [
    'expectedresponse',
    'expected response',
    'response',
    'reply',
    'answer',
    'ожидаемый ответ',
    'ответ',
    'ответ собеседника',
    'respuesta esperada',
    'respuesta',
    '返答',
    '返事',
    '応答',
  ],
  politeness: [
    'politeness',
    'register',
    'formality',
    'style',
    'вежливость',
    'уровень вежливости',
    'регистр',
    'стиль',
    'cortesía',
    'cortesia',
    'registro',
    'formalidad',
    '丁寧さ',
    '待遇表現',
    '敬語',
  ],
  verbClass: [
    'verbclass',
    'verb class',
    'verb type',
    'conjugation class',
    'класс глагола',
    'тип глагола',
    'спряжение',
    'clase de verbo',
    'tipo de verbo',
    'clase verbal',
    '動詞のグループ',
    '動詞活用',
    '動詞のタイプ',
  ],
  verbForms: [
    'verbforms',
    'verb forms',
    'forms',
    'conjugation',
    'формы глагола',
    'формы',
    'спряжение глагола',
    'formas del verbo',
    'formas verbales',
    'formas',
    '動詞の活用',
    '活用形',
  ],
  adjectiveClass: [
    'adjectiveclass',
    'adjective class',
    'adjective type',
    'класс прилагательного',
    'тип прилагательного',
    'clase de adjetivo',
    'tipo de adjetivo',
    '形容詞のタイプ',
    '形容詞のグループ',
    '形容動詞',
  ],
  adjectiveForms: [
    'adjectiveforms',
    'adjective forms',
    'формы прилагательного',
    'formas del adjetivo',
    'formas adjetivales',
    '形容詞の活用',
  ],
  observedForms: [
    'observedforms',
    'observed forms',
    'seen forms',
    'encountered forms',
    'встреченные формы',
    'формы в тексте',
    'formas encontradas',
    'formas observadas',
    '出会った形',
    '見た形',
    '出会ったフォーム',
  ],
}

const ALL_ALIASES = new Set(
  Object.values(FIELD_ALIASES).flatMap((aliases) =>
    aliases.flatMap((alias) => [normalizeHeader(alias), compactHeader(alias)]),
  ),
)

function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[«»"'`]/g, ' ')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[：:]+$/g, '')
    .trim()
}

function compactHeader(value: string): string {
  return normalizeHeader(value).replace(/[\s()[\]{}（）【】.,，、/]+/g, '')
}

function withoutParenthetical(value: string): string {
  return normalizeHeader(value)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/（[^）]*）/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function aliasScore(header: string, alias: string): number {
  const normalized = normalizeHeader(header)
  if (!normalized) return 0
  const aliasNormalized = normalizeHeader(alias)
  if (normalized === aliasNormalized) return 4
  const stripped = withoutParenthetical(header)
  if (stripped && stripped === aliasNormalized) return 3
  const compact = compactHeader(header)
  const aliasCompact = compactHeader(alias)
  if (compact && compact === aliasCompact) return 2
  return 0
}

function headerAliasScore(header: string): number {
  const normalized = normalizeHeader(header)
  if (!normalized) return 0
  if (ALL_ALIASES.has(normalized) || ALL_ALIASES.has(compactHeader(header))) {
    return 4
  }
  const stripped = withoutParenthetical(header)
  return stripped &&
    (ALL_ALIASES.has(stripped) || ALL_ALIASES.has(compactHeader(stripped)))
    ? 3
    : 0
}

const KANJI_FRONT_ALIASES = [
  'kanji',
  'кандзи',
  '漢字',
  '字',
  '漢字表記',
]

const KANA_FRONT_ALIASES = new Set(['кана', 'kana', 'かな', '仮名'])

function aliasesFor(field: CsvImportField, template: CardTemplate): string[] {
  if (field === 'front' && template === 'kanji') {
    return [
      ...FIELD_ALIASES[field].filter(
        (alias) => !KANA_FRONT_ALIASES.has(alias),
      ),
      ...KANJI_FRONT_ALIASES,
    ]
  }
  return FIELD_ALIASES[field]
}

export interface CsvMappingResult {
  mapping: Partial<Record<CsvImportField, number>>
  autoFields: CsvImportField[]
}

/**
 * Сопоставляет колонки с полями шаблона по заголовкам.
 * Одна колонка достаётся только одному полю; точные совпадения важнее
 * совпадений без пояснений в скобках и без разделителей.
 */
export function autoMapColumns(
  template: CardTemplate,
  headers: string[],
): CsvMappingResult {
  const fields = csvFieldsForTemplate(template)
  const candidates: Array<{
    field: CsvImportField
    column: number
    score: number
    fieldIndex: number
  }> = []

  fields.forEach((field, fieldIndex) => {
    const aliases = aliasesFor(field.key, template)
    headers.forEach((header, column) => {
      let best = 0
      for (const alias of aliases) {
        best = Math.max(best, aliasScore(header, alias))
      }
      if (best > 0) {
        candidates.push({ field: field.key, column, score: best, fieldIndex })
      }
    })
  })

  candidates.sort(
    (left, right) =>
      right.score - left.score ||
      left.fieldIndex - right.fieldIndex ||
      left.column - right.column,
  )

  const mapping: Partial<Record<CsvImportField, number>> = {}
  const autoFields: CsvImportField[] = []
  const usedColumns = new Set<number>()
  for (const candidate of candidates) {
    if (mapping[candidate.field] !== undefined) continue
    if (usedColumns.has(candidate.column)) continue
    mapping[candidate.field] = candidate.column
    autoFields.push(candidate.field)
    usedColumns.add(candidate.column)
  }

  return {
    mapping,
    autoFields: fields
      .map((field) => field.key)
      .filter((field) => autoFields.includes(field)),
  }
}

const JAPANESE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u

function looksLikeHeaderCell(value: string): boolean {
  const text = value.trim()
  if (!text || text.length > 32) return false
  if (/\d/.test(text)) return false
  return /^[\p{L}\p{M}\s_'’.\-()]+$/u.test(text)
}

/**
 * Пытается определить, является ли первая строка заголовком.
 * Консервативно: явные совпадения с алиасами или строка без японского текста
 * перед строкой с японскими данными. Ручной переключатель остаётся главнее.
 */
export function detectHeaderRow(rows: string[][]): boolean {
  const first = (rows[0] ?? []).map((cell) => cell.trim())
  if (!first.some(Boolean)) return false

  const aliasMatches = first.filter((cell) => headerAliasScore(cell) > 0).length
  if (aliasMatches >= 2) return true
  if (aliasMatches === 1 && first.filter(Boolean).length === 1) return true

  const nonEmpty = first.filter(Boolean)
  if (nonEmpty.some((cell) => JAPANESE.test(cell))) return false

  const second = rows[1]
  if (!second) return false
  if (!nonEmpty.every(looksLikeHeaderCell)) return false
  return second.some((cell) => JAPANESE.test(cell.trim()))
}

/**
 * Подсказка сопоставления по порядку колонок для файла без заголовков.
 * Не применяется автоматически: пользователь подтверждает её кнопкой.
 */
export function suggestMappingByOrder(
  template: CardTemplate,
  columnCount: number,
): Partial<Record<CsvImportField, number>> {
  const fields = csvFieldsForTemplate(template)
  const mapping: Partial<Record<CsvImportField, number>> = {}
  const count = Math.min(columnCount, fields.length)
  for (let index = 0; index < count; index += 1) {
    mapping[fields[index].key] = index
  }
  return mapping
}
