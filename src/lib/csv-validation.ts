import type {
  CardTemplate,
  KanjiReadingType,
  PhrasePoliteness,
} from '../types'
import { ADJECTIVE_FORMS, ADJECTIVE_CLASSES } from './adjective-forms'
import { isSingleKanji } from './card-text'
import { detectKanaScript } from './kana-script'
import { PHRASE_POLITENESS_OPTIONS } from './phrase-card'
import { VERB_FORMS, VERB_CLASSES } from './verb-forms'

export type CsvValidationCode =
  | 'frontRequired'
  | 'meaningRequired'
  | 'kanjiSingle'
  | 'kanjiNeedsMeaningOrReading'
  | 'politenessInvalid'
  | 'verbClassInvalid'
  | 'adjectiveClassInvalid'
  | 'readingTypeInvalid'
  | 'readingsMalformed'
  | 'kanaFrontNotKana'
  | 'readingMissing'
  | 'kanjiReadingsMissing'
  | 'formEntryIgnored'

export interface CsvValidationIssue {
  code: CsvValidationCode
  severity: 'error' | 'warning'
}

export interface CsvValidationResult {
  errors: CsvValidationIssue[]
  warnings: CsvValidationIssue[]
}

export interface CsvValidationInput {
  template: CardTemplate
  front: string
  meaning: string
  politeness?: string
  verbClass?: string
  adjectiveClass?: string
  readings?: string
  verbForms?: string
  adjectiveForms?: string
}

const READING_TYPE_VALUES: KanjiReadingType[] = ['on', 'kun', 'nanori']
const PHRASE_POLITENESS_VALUES: PhrasePoliteness[] =
  PHRASE_POLITENESS_OPTIONS.map((option) => option.value)
const VERB_FORM_KEYS = VERB_FORMS.map((item) => item.key)
const ADJECTIVE_FORM_KEYS = ADJECTIVE_FORMS.map((item) => item.key)

export interface ParsedReadingsEntry {
  kana: string
  type?: KanjiReadingType
}

export interface ParsedReadingsList {
  entries: ParsedReadingsEntry[]
  invalid: boolean
  error?: 'emptyKana' | 'invalidType'
}

/** Разбирает список чтений кандзи в формате «кана:тип; …». */
export function parseCsvReadingsList(value: string): ParsedReadingsList {
  const entries: ParsedReadingsEntry[] = []
  for (const part of value.split(/[,;|\n]/)) {
    const item = part.trim()
    if (!item) continue
    const [rawKana, ...rest] = item.split(/[:：]/)
    const kana = rawKana.trim()
    if (!kana) return { entries: [], invalid: true, error: 'emptyKana' }
    const rawType = rest.join(':').trim().toLowerCase()
    if (rawType && !READING_TYPE_VALUES.includes(rawType as KanjiReadingType)) {
      return { entries: [], invalid: true, error: 'invalidType' }
    }
    entries.push({
      kana,
      ...(rawType ? { type: rawType as KanjiReadingType } : {}),
    })
  }
  return { entries, invalid: false }
}

function enumInvalid(value: string | undefined, allowed: readonly string[]): boolean {
  const text = (value ?? '').trim().toLowerCase()
  return Boolean(text) && !allowed.includes(text)
}

function hasIgnoredFormEntries(
  value: string | undefined,
  allowed: readonly string[],
): boolean {
  if (!value) return false
  for (const entry of value.split(/[,;|\n]/)) {
    const part = entry.trim()
    if (!part) continue
    const separator = part.search(/[=:]/)
    if (separator <= 0) return true
    const key = part.slice(0, separator).trim()
    const formValue = part.slice(separator + 1).trim()
    if (!allowed.includes(key) || !formValue) return true
  }
  return false
}

/**
 * Проверяет строку CSV по правилам шаблона до построения карточки.
 * Возвращает блокирующие ошибки и мягкие предупреждения отдельно;
 * нормализацию и подстановку значений функция не выполняет.
 */
export function validateCsvRow(input: CsvValidationInput): CsvValidationResult {
  const errors: CsvValidationIssue[] = []
  const warnings: CsvValidationIssue[] = []
  const front = input.front.trim()

  if (!front) {
    return {
      errors: [{ code: 'frontRequired', severity: 'error' }],
      warnings,
    }
  }

  if (input.template === 'kanji') {
    if (!isSingleKanji(front)) {
      errors.push({ code: 'kanjiSingle', severity: 'error' })
    }
    const readings = (input.readings ?? '').trim()
    if (readings) {
      const parsed = parseCsvReadingsList(readings)
      if (parsed.invalid) {
        errors.push({
          code:
            parsed.error === 'invalidType'
              ? 'readingTypeInvalid'
              : 'readingsMalformed',
          severity: 'error',
        })
      }
    }
    return { errors, warnings }
  }

  if (!input.meaning.trim()) {
    errors.push({ code: 'meaningRequired', severity: 'error' })
  }

  if (input.template === 'phrase') {
    if (enumInvalid(input.politeness, PHRASE_POLITENESS_VALUES)) {
      errors.push({ code: 'politenessInvalid', severity: 'error' })
    }
  }

  if (input.template === 'verb') {
    if (enumInvalid(input.verbClass, VERB_CLASSES)) {
      errors.push({ code: 'verbClassInvalid', severity: 'error' })
    }
    if (hasIgnoredFormEntries(input.verbForms, VERB_FORM_KEYS)) {
      warnings.push({ code: 'formEntryIgnored', severity: 'warning' })
    }
  }

  if (input.template === 'adjective') {
    if (enumInvalid(input.adjectiveClass, ADJECTIVE_CLASSES)) {
      errors.push({ code: 'adjectiveClassInvalid', severity: 'error' })
    }
    if (hasIgnoredFormEntries(input.adjectiveForms, ADJECTIVE_FORM_KEYS)) {
      warnings.push({ code: 'formEntryIgnored', severity: 'warning' })
    }
  }

  if (input.template === 'kana' && detectKanaScript(front) === null) {
    warnings.push({ code: 'kanaFrontNotKana', severity: 'warning' })
  }

  return { errors, warnings }
}

export function validationMessageKey(code: CsvValidationCode): string {
  return `data.validation.${code}`
}
