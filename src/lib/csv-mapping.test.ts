import { describe, expect, it } from 'vitest'
import {
  autoMapColumns,
  detectHeaderRow,
  suggestMappingByOrder,
} from './csv-mapping'

describe('csv-mapping', () => {
  it('распознаёт английские заголовки и нормализует регистр и разделители', () => {
    const result = autoMapColumns('word', [
      ' Front ',
      'READING',
      'mean_ing',
      'Note',
      'tags',
    ])
    expect(result.mapping).toEqual({
      front: 0,
      reading: 1,
      meaning: 2,
      note: 3,
      tags: 4,
    })
    expect(result.autoFields).toEqual([
      'front',
      'reading',
      'meaning',
      'note',
      'tags',
    ])
  })

  it('распознаёт русские и японские заголовки', () => {
    expect(
      autoMapColumns('word', ['Слово', 'Чтение', 'Перевод', 'Заметка', 'Теги'])
        .mapping,
    ).toMatchObject({
      front: 0,
      reading: 1,
      meaning: 2,
      note: 3,
      tags: 4,
    })

    expect(
      autoMapColumns('kanji', ['漢字', '意味', '読み']).mapping,
    ).toMatchObject({
      front: 0,
      meaning: 1,
      readingKana: 2,
    })
  })

  it('не путает «Написание кандзи» с основным полем слова', () => {
    const result = autoMapColumns('word', ['front', 'kanaForm', 'kanjiForm', 'meaning'])
    expect(result.mapping).toMatchObject({
      front: 0,
      kanjiForm: 2,
      meaning: 3,
    })
    const kanjiOnly = autoMapColumns('word', ['kanjiForm', 'meaning'])
    expect(kanjiOnly.mapping.kanjiForm).toBe(0)
    expect(kanjiOnly.mapping.front).toBeUndefined()
  })

  it('не назначает одну колонку двум полям и понимает новые поля', () => {
    const result = autoMapColumns('verb', [
      'kana_form',
      'meaning',
      'reading_transcription',
      'verb-class',
      'observed forms',
    ])
    expect(result.mapping.front).toBe(0)
    expect(result.mapping.meaning).toBe(1)
    expect(result.mapping.verbClass).toBe(3)
    expect(result.mapping.observedForms).toBe(4)
    const columns = Object.values(result.mapping)
    expect(new Set(columns).size).toBe(columns.length)
  })

  it('распознаёт множественные чтения кандзи отдельно от старого чтения', () => {
    const result = autoMapColumns('kanji', [
      'front',
      'meaning',
      'readings',
      'reading_kana',
      'reading_transcription',
    ])
    expect(result.mapping).toMatchObject({
      front: 0,
      meaning: 1,
      readings: 2,
      readingKana: 3,
      readingTranscription: 4,
    })
  })

  it('определяет строку заголовков и не путает её с японскими данными', () => {
    expect(
      detectHeaderRow([
        ['front', 'reading', 'meaning'],
        ['水', 'みず', 'вода'],
      ]),
    ).toBe(true)
    expect(
      detectHeaderRow([
        ['水', 'みず', 'вода'],
        ['火', 'ひ', 'огонь'],
      ]),
    ).toBe(false)
    expect(
      detectHeaderRow([
        ['expression', 'definition'],
        ['水', 'вода'],
      ]),
    ).toBe(true)
    expect(
      detectHeaderRow([
        ['みず', 'mizu', 'вода'],
        ['ひ', 'hi', 'огонь'],
      ]),
    ).toBe(false)
  })

  it('предлагает сопоставление по порядку для файла без заголовков', () => {
    expect(suggestMappingByOrder('word', 3)).toEqual({
      front: 0,
      reading: 1,
      meaning: 2,
    })
    expect(suggestMappingByOrder('phrase', 2)).toEqual({
      front: 0,
      reading: 1,
    })
  })
})
