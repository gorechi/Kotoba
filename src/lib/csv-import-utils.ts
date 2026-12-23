import type { Card, CardReading, CardTemplate } from '../types'
import {
  decodeDelimitedBytes,
  detectDelimiter,
  parseDelimited,
  type DelimitedEncoding,
  type Delimiter,
} from './delimited'
import type { CsvImportField } from './csv-fields'
import type { CsvValidationCode, CsvValidationIssue } from './csv-validation'
import type { DuplicateReason } from './duplicates'
import { normalizeReadingKana } from './kanji-readings'

export type ImportField = CsvImportField

export type AutoFilledField =
  | 'reading'
  | 'kanaForm'
  | 'kanjiForm'
  | 'verbClass'
  | 'adjectiveClass'
  | 'readings'

export type DuplicateAction = 'skip' | 'update' | 'add'
export type MergeMode = 'merge' | 'replace'

export interface PreviewDuplicate {
  kind: 'existing' | 'row'
  card: Card
  reason: DuplicateReason
  /** Номер строки этого же файла, с которой совпала текущая. */
  rowIndex?: number
}

export type PreviewFilter = 'all' | 'new' | 'duplicate' | 'error'

export interface PreviewRow {
  index: number
  card: Card | null
  autoFields: AutoFilledField[]
  errors: CsvValidationIssue[]
  warnings: CsvValidationIssue[]
  searchText: string
  duplicate?: PreviewDuplicate
}

export interface BuiltCard {
  card: Card | null
  autoFields: AutoFilledField[]
  errors: CsvValidationIssue[]
  warnings: CsvValidationIssue[]
}

export interface ImportNotice {
  text: string
  undo?: boolean
}

export type QueueStatus = 'pending' | 'active' | 'imported' | 'error'

export interface ImportFileSettings {
  template: CardTemplate
  encodingMode: DelimitedEncoding
  delimiterMode: 'auto' | Delimiter
  hasHeader: boolean
  autofillEnabled: boolean
}

export interface ImportQueueItem {
  id: string
  name: string
  bytes: Uint8Array
  rowsCount: number
  status: QueueStatus
  error?: string
  settings: ImportFileSettings
  mapping?: Partial<Record<ImportField, number>>
  autoMapped?: ImportField[]
}

export const QUEUE_STATUS_KEYS: Record<QueueStatus, string> = {
  pending: 'data.queueStatusPending',
  active: 'data.queueStatusActive',
  imported: 'data.queueStatusImported',
  error: 'data.queueStatusError',
}

export interface UpdateOptions {
  readingMode: MergeMode
  tagMode: MergeMode
  observedFormsMode: MergeMode
  updateTemplate: boolean
}

export interface FieldChange {
  key: ChangeFieldKey
  labelKey: string
  before: string
  after: string
}

export type ChangeFieldKey =
  | 'template'
  | 'front'
  | 'meaning'
  | 'reading'
  | 'readings'
  | 'note'
  | 'tags'
  | 'mnemonic'
  | 'kanaForm'
  | 'kanjiForm'
  | 'literal'
  | 'situation'
  | 'expectedResponse'
  | 'politeness'
  | 'observedForms'
  | 'verbClass'
  | 'verbForms'
  | 'adjectiveClass'
  | 'adjectiveForms'

export const CHANGE_FIELDS: Array<{ key: ChangeFieldKey; labelKey: string }> = [
  { key: 'template', labelKey: 'data.fieldTemplate' },
  { key: 'front', labelKey: 'data.fieldKanaForm' },
  { key: 'meaning', labelKey: 'data.fieldMeaning' },
  { key: 'reading', labelKey: 'data.fieldReading' },
  { key: 'readings', labelKey: 'data.fieldReadings' },
  { key: 'note', labelKey: 'data.fieldNote' },
  { key: 'tags', labelKey: 'data.fieldTags' },
  { key: 'mnemonic', labelKey: 'data.fieldMnemonic' },
  { key: 'kanaForm', labelKey: 'data.fieldKanaForm' },
  { key: 'kanjiForm', labelKey: 'data.fieldKanjiForm' },
  { key: 'literal', labelKey: 'data.fieldLiteral' },
  { key: 'situation', labelKey: 'data.fieldSituation' },
  { key: 'expectedResponse', labelKey: 'data.fieldExpectedResponse' },
  { key: 'politeness', labelKey: 'data.fieldPoliteness' },
  { key: 'observedForms', labelKey: 'data.fieldObservedForms' },
  { key: 'verbClass', labelKey: 'data.fieldVerbClass' },
  { key: 'verbForms', labelKey: 'data.fieldVerbForms' },
  { key: 'adjectiveClass', labelKey: 'data.fieldAdjectiveClass' },
  { key: 'adjectiveForms', labelKey: 'data.fieldAdjectiveForms' },
]

export const PREVIEW_PAGE_SIZE = 20

export const PREVIEW_FILTERS: Array<{ value: PreviewFilter; labelKey: string }> = [
  { value: 'all', labelKey: 'data.previewFilterAll' },
  { value: 'new', labelKey: 'data.previewFilterNew' },
  { value: 'duplicate', labelKey: 'data.previewFilterDuplicates' },
  { value: 'error', labelKey: 'data.previewFilterErrors' },
]

export interface ImportSummary {
  newCount: number
  duplicateCount: number
  errorCount: number
  warningCount: number
  willAdd: number
  willUpdate: number
  willSkip: number
  errorTypes: Array<{ code: CsvValidationCode; count: number }>
}

export function parseTags(value: string): string[] {
  return [
    ...new Set(
      value
        .split(/[,;|\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ]
}

export function parseEnum<T extends string>(
  value: string,
  allowed: readonly T[],
): { value?: T; invalid: boolean } {
  const text = value.trim().toLowerCase()
  if (!text) return { invalid: false }
  if (!allowed.includes(text as T)) return { invalid: true }
  return { value: text as T, invalid: false }
}

export function parseFormOverrides<K extends string>(
  value: string,
  allowed: readonly K[],
): Partial<Record<K, string>> | undefined {
  const forms: Partial<Record<K, string>> = {}
  for (const entry of value.split(/[,;|\n]/)) {
    const part = entry.trim()
    if (!part) continue
    const separator = part.search(/[=:]/)
    if (separator <= 0) continue
    const key = part.slice(0, separator).trim() as K
    const formValue = part.slice(separator + 1).trim()
    if (!allowed.includes(key) || !formValue) continue
    forms[key] = formValue
  }
  return Object.keys(forms).length ? forms : undefined
}

export function mergeReadings(
  existing: CardReading[],
  imported: CardReading[],
): CardReading[] {
  const result = existing.map((item) => ({ ...item }))
  for (const item of imported) {
    const match = result.find((entry) => {
      const existingKana = normalizeReadingKana(entry.kana)
      const importedKana = normalizeReadingKana(item.kana)
      if (existingKana || importedKana) return existingKana === importedKana
      return entry.transcription === item.transcription
    })
    if (!match) {
      result.push({ ...item })
      continue
    }
    if (!match.transcription.trim() && item.transcription.trim()) {
      match.transcription = item.transcription
    }
    if (!match.type && item.type) match.type = item.type
  }
  return result
}

export function mergeUniqueValues(
  existing: string[],
  incoming: string[],
): string[] {
  return [...new Set([...existing, ...incoming])]
}

export function hashString(value: string): string {
  let hash = 5381
  for (let index = 0; index < value.length; index += 1) {
    hash = ((hash << 5) + hash + value.charCodeAt(index)) | 0
  }
  return `${value.length}:${hash}`
}

export function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

export function countRowsForBytes(
  bytes: Uint8Array,
  settings: ImportFileSettings,
): number {
  try {
    const text = decodeDelimitedBytes(bytes, settings.encodingMode).text
    if (!text.trim()) return 0
    const delimiter =
      settings.delimiterMode === 'auto'
        ? detectDelimiter(text)
        : settings.delimiterMode
    const rows = parseDelimited(text, delimiter).filter((row) =>
      row.some((cell) => cell.trim() !== ''),
    )
    return Math.max(0, rows.length - (settings.hasHeader && rows.length ? 1 : 0))
  } catch {
    return 0
  }
}
