import type { CardTemplate } from '../types'
import { cardTemplateCapabilities } from './card-templates'

export type CsvImportField =
  | 'front'
  | 'reading'
  | 'meaning'
  | 'note'
  | 'tags'
  | 'mnemonic'
  | 'kanjiForm'
  | 'literal'
  | 'situation'
  | 'expectedResponse'
  | 'politeness'
  | 'readingKana'
  | 'readingTranscription'
  | 'readings'
  | 'verbClass'
  | 'verbForms'
  | 'adjectiveClass'
  | 'adjectiveForms'
  | 'observedForms'

export interface CsvFieldDef {
  key: CsvImportField
  labelKey: string
  required?: boolean
}

/** Список полей импорта зависит от возможностей шаблона. */
export function csvFieldsForTemplate(template: CardTemplate): CsvFieldDef[] {
  const capabilities = cardTemplateCapabilities(template)
  const fields: CsvFieldDef[] = [
    {
      key: 'front',
      labelKey:
        capabilities.script === 'kana'
          ? 'data.fieldFrontKana'
          : capabilities.script === 'kanji'
            ? 'data.fieldFrontKanji'
            : capabilities.script === 'phrase'
              ? 'data.fieldFrontPhrase'
              : 'data.fieldKanaForm',
      required: true,
    },
  ]

  if (capabilities.readings) {
    fields.push(
      { key: 'readings', labelKey: 'data.fieldReadings' },
      { key: 'readingKana', labelKey: 'data.fieldReadingKana' },
      { key: 'readingTranscription', labelKey: 'data.fieldReadingTranscription' },
    )
  } else {
    fields.push({ key: 'reading', labelKey: 'data.fieldReading' })
  }

  fields.push({ key: 'meaning', labelKey: 'data.fieldMeaning', required: true })

  if (capabilities.kanjiForm) {
    fields.push({ key: 'kanjiForm', labelKey: 'data.fieldKanjiForm' })
  }

  if (capabilities.script === 'phrase') {
    fields.push(
      { key: 'literal', labelKey: 'data.fieldLiteral' },
      { key: 'situation', labelKey: 'data.fieldSituation' },
      { key: 'expectedResponse', labelKey: 'data.fieldExpectedResponse' },
      { key: 'politeness', labelKey: 'data.fieldPoliteness' },
    )
  }

  if (capabilities.forms === 'verb') {
    fields.push(
      { key: 'verbClass', labelKey: 'data.fieldVerbClass' },
      { key: 'verbForms', labelKey: 'data.fieldVerbForms' },
    )
  }
  if (capabilities.forms === 'adjective') {
    fields.push(
      { key: 'adjectiveClass', labelKey: 'data.fieldAdjectiveClass' },
      { key: 'adjectiveForms', labelKey: 'data.fieldAdjectiveForms' },
    )
  }
  if (capabilities.forms !== null) {
    fields.push({ key: 'observedForms', labelKey: 'data.fieldObservedForms' })
  }

  fields.push(
    { key: 'note', labelKey: 'data.fieldNote' },
    { key: 'mnemonic', labelKey: 'data.fieldMnemonic' },
    { key: 'tags', labelKey: 'data.fieldTags' },
  )
  return fields
}
