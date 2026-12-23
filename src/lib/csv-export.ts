import type { Card } from '../types'
import { isKanaOnly } from './card-forms'
import { isWordLikeTemplate } from './card-templates'
import { effectiveReadingType } from './kanji-readings'

export type CsvExportColumn =
  | 'template'
  | 'front'
  | 'reading'
  | 'meaning'
  | 'note'
  | 'tags'
  | 'mnemonic'
  | 'kanaForm'
  | 'kanjiForm'
  | 'readings'
  | 'literal'
  | 'situation'
  | 'expectedResponse'
  | 'politeness'
  | 'verbClass'
  | 'verbForms'
  | 'adjectiveClass'
  | 'adjectiveForms'
  | 'observedForms'

/** Колонки под текущие шаблоны карточек в экспортируемом наборе. */
export function csvExportColumns(cards: Card[]): CsvExportColumn[] {
  const templates = new Set(cards.map((card) => card.template))
  const hasWordLike = [...templates].some(isWordLikeTemplate)
  const hasKanji = templates.has('kanji')
  const hasPhrase = templates.has('phrase')
  const hasVerb = templates.has('verb')
  const hasAdjective = templates.has('adjective')

  const columns: CsvExportColumn[] = ['template', 'front']
  if (!hasKanji || templates.size > 1) columns.push('reading')
  columns.push('meaning', 'note', 'tags', 'mnemonic')

  if (hasWordLike) columns.push('kanaForm', 'kanjiForm')
  if (hasKanji) columns.push('readings')
  if (hasPhrase) {
    columns.push('literal', 'situation', 'expectedResponse', 'politeness')
  }
  if (hasVerb) columns.push('verbClass', 'verbForms')
  if (hasAdjective) columns.push('adjectiveClass', 'adjectiveForms')
  if (hasVerb || hasAdjective) columns.push('observedForms')

  return columns
}

function exportWordFront(card: Card): string {
  if (!isWordLikeTemplate(card.template)) return card.front
  const kanaForm = card.kanaForm?.trim() ?? ''
  return kanaForm || card.front
}

function exportWordKanjiForm(card: Card): string {
  if (!isWordLikeTemplate(card.template)) return ''
  const kanjiForm = card.kanjiForm?.trim() ?? ''
  if (kanjiForm) return kanjiForm
  const front = card.front.trim()
  return front && !isKanaOnly(front) ? front : ''
}

function formatReadings(card: Card): string {
  if (card.template !== 'kanji') return ''
  return card.readings
    .map((reading) => {
      const kana = reading.kana.trim()
      if (!kana) return ''
      const type = reading.type ?? effectiveReadingType(card.front, reading)
      return type ? `${kana}:${type}` : kana
    })
    .filter(Boolean)
    .join('; ')
}

function formatFormOverrides(
  forms: Partial<Record<string, string>> | undefined,
): string {
  if (!forms) return ''
  return Object.entries(forms)
    .filter(([, value]) => Boolean(value?.trim()))
    .map(([key, value]) => `${key}=${(value ?? '').trim()}`)
    .join('; ')
}

function exportValue(card: Card, column: CsvExportColumn): string {
  switch (column) {
    case 'template':
      return card.template
    case 'front':
      return exportWordFront(card)
    case 'reading':
      return card.reading ?? ''
    case 'meaning':
      return card.meaning ?? ''
    case 'note':
      return card.note ?? ''
    case 'tags':
      return card.tags.join(', ')
    case 'mnemonic':
      return card.mnemonic ?? ''
    case 'kanaForm':
      return isWordLikeTemplate(card.template) ? (card.kanaForm?.trim() ?? '') : ''
    case 'kanjiForm':
      return exportWordKanjiForm(card)
    case 'readings':
      return formatReadings(card)
    case 'literal':
      return card.template === 'phrase' ? (card.literal ?? '') : ''
    case 'situation':
      return card.template === 'phrase' ? (card.situation ?? '') : ''
    case 'expectedResponse':
      return card.template === 'phrase' ? (card.expectedResponse ?? '') : ''
    case 'politeness':
      return card.template === 'phrase' ? (card.politeness ?? 'neutral') : ''
    case 'verbClass':
      return card.template === 'verb' ? (card.verbClass ?? '') : ''
    case 'verbForms':
      return card.template === 'verb' ? formatFormOverrides(card.verbForms) : ''
    case 'adjectiveClass':
      return card.template === 'adjective' ? (card.adjectiveClass ?? '') : ''
    case 'adjectiveForms':
      return card.template === 'adjective'
        ? formatFormOverrides(card.adjectiveForms)
        : ''
    case 'observedForms':
      return (card.observedForms ?? []).join(', ')
  }
}

export function encodeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

/**
 * Экспортирует карточки в CSV с UTF-8 BOM. Колонки совпадают с полями
 * импорта, поэтому выгрузку можно открыть в Excel/Google Sheets и вернуть обратно.
 */
export function exportCardsToCsv(cards: Card[]): string {
  const columns = csvExportColumns(cards)
  const lines = [
    columns.join(','),
    ...cards.map((card) =>
      columns.map((column) => encodeCsvCell(exportValue(card, column))).join(','),
    ),
  ]
  return `\uFEFF${lines.join('\r\n')}\r\n`
}
