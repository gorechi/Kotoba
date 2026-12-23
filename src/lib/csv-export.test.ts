import { describe, expect, it } from 'vitest'
import {
  csvExportColumns,
  encodeCsvCell,
  exportCardsToCsv,
} from './csv-export'
import { autoMapColumns } from './csv-mapping'
import { parseDelimited } from './delimited'
import { makeCard } from '../test/factories'

describe('csv-export columns', () => {
  it('подбирает колонки под шаблоны карточек', () => {
    expect(csvExportColumns([makeCard({ template: 'word' })])).toEqual([
      'template',
      'front',
      'reading',
      'meaning',
      'note',
      'tags',
      'mnemonic',
      'kanaForm',
      'kanjiForm',
    ])
    expect(csvExportColumns([makeCard({ template: 'kanji' })])).toContain(
      'readings',
    )
    expect(
      csvExportColumns([makeCard({ template: 'kanji' })]),
    ).not.toContain('reading')
    expect(csvExportColumns([makeCard({ template: 'phrase' })])).toEqual(
      expect.arrayContaining([
        'literal',
        'situation',
        'expectedResponse',
        'politeness',
      ]),
    )
    expect(csvExportColumns([makeCard({ template: 'verb' })])).toEqual(
      expect.arrayContaining(['verbClass', 'verbForms', 'observedForms']),
    )
    expect(csvExportColumns([makeCard({ template: 'adjective' })])).toEqual(
      expect.arrayContaining([
        'adjectiveClass',
        'adjectiveForms',
        'observedForms',
      ]),
    )
  })

  it('не добавляет устаревшие колонки JLPT и частоты', () => {
    const columns = csvExportColumns([
      makeCard({ template: 'word' }),
      makeCard({ template: 'kanji' }),
      makeCard({ template: 'phrase' }),
      makeCard({ template: 'verb' }),
      makeCard({ template: 'adjective' }),
      makeCard({ template: 'kana' }),
    ])
    expect(columns).not.toContain('jlpt')
    expect(columns).not.toContain('frequency')
  })
})

describe('exportCardsToCsv', () => {
  it('пишет BOM, CRLF и экранирует кавычки, запятые и переводы строк', () => {
    const csv = exportCardsToCsv([
      makeCard({
        template: 'phrase',
        front: 'お疲れ様です',
        reading: 'otsukaresama desu',
        meaning: 'спасибо, "спасибо"',
        note: 'строка 1\nстрока 2',
        tags: ['тег', 'ещё'],
        mnemonic: 'запомнить',
        literal: 'дословно',
        situation: 'после работы',
        expectedResponse: 'お疲れ様です',
        politeness: 'polite',
      }),
    ])

    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv.endsWith('\r\n')).toBe(true)
    const rows = parseDelimited(csv, ',')
    expect(rows).toHaveLength(2)
    const headers = rows[0]
    const cell = (name: string) => rows[1][headers.indexOf(name)]
    expect(cell('template')).toBe('phrase')
    expect(cell('front')).toBe('お疲れ様です')
    expect(cell('meaning')).toBe('спасибо, "спасибо"')
    expect(cell('note')).toBe('строка 1\nстрока 2')
    expect(cell('tags')).toBe('тег, ещё')
    expect(cell('literal')).toBe('дословно')
    expect(cell('situation')).toBe('после работы')
    expect(cell('expectedResponse')).toBe('お疲れ様です')
    expect(cell('politeness')).toBe('polite')
  })

  it('кодирует чтения кандзи с типами и формы глагола', () => {
    const csv = exportCardsToCsv([
      makeCard({
        template: 'kanji',
        front: '水',
        meaning: 'вода',
        readings: [
          { id: 'r1', kana: 'すい', transcription: 'sui', type: 'on' },
          { id: 'r2', kana: 'みず', transcription: 'mizu', type: 'kun' },
        ],
      }),
      makeCard({
        template: 'verb',
        front: '書く',
        kanaForm: 'かく',
        reading: 'kaku',
        meaning: 'писать',
        verbClass: 'godan',
        verbForms: { te: '書いて', ta: '書いた' },
        observedForms: ['書きます'],
      }),
    ])

    const rows = parseDelimited(csv, ',')
    const headers = rows[0]
    const cell = (row: number, name: string) =>
      rows[row][headers.indexOf(name)]
    expect(cell(1, 'readings')).toBe('すい:on; みず:kun')
    expect(cell(2, 'front')).toBe('かく')
    expect(cell(2, 'kanaForm')).toBe('かく')
    expect(cell(2, 'kanjiForm')).toBe('書く')
    expect(cell(2, 'verbClass')).toBe('godan')
    expect(cell(2, 'verbForms')).toBe('te=書いて; ta=書いた')
    expect(cell(2, 'observedForms')).toBe('書きます')
  })

  it('экспортирует слово с каной и кандзи в формате импорта', () => {
    const csv = exportCardsToCsv([
      makeCard({
        template: 'word',
        front: '食べる',
        kanaForm: 'たべる',
        kanjiForm: '食べる',
        reading: 'taberu',
        meaning: 'есть',
      }),
    ])
    const rows = parseDelimited(csv, ',')
    const headers = rows[0]
    const mapped = autoMapColumns('word', headers)

    expect(mapped.mapping.front).toBe(headers.indexOf('front'))
    expect(mapped.mapping.kanjiForm).toBe(headers.indexOf('kanjiForm'))
    expect(rows[1][headers.indexOf('front')]).toBe('たべる')
    expect(rows[1][headers.indexOf('kanaForm')]).toBe('たべる')
    expect(rows[1][headers.indexOf('kanjiForm')]).toBe('食べる')
  })

  it('автосопоставление импорта находит поля по заголовкам экспорта', () => {
    const csv = exportCardsToCsv([
      makeCard({ template: 'word' }),
      makeCard({ template: 'kanji' }),
      makeCard({ template: 'phrase' }),
      makeCard({ template: 'verb' }),
      makeCard({ template: 'adjective' }),
      makeCard({ template: 'kana' }),
    ])
    const headers = parseDelimited(csv, ',')[0]

    for (const template of [
      'word',
      'verb',
      'adjective',
      'phrase',
      'kanji',
      'kana',
    ] as const) {
      const { mapping } = autoMapColumns(template, headers)
      expect(mapping.front).toBe(headers.indexOf('front'))
      expect(mapping.meaning).toBe(headers.indexOf('meaning'))
      if (template === 'kanji') {
        expect(mapping.readings).toBe(headers.indexOf('readings'))
      } else {
        expect(mapping.reading).toBe(headers.indexOf('reading'))
      }
    }
  })

  it('экранирует одну ячейку по правилам CSV', () => {
    expect(encodeCsvCell('plain')).toBe('plain')
    expect(encodeCsvCell('a,b')).toBe('"a,b"')
    expect(encodeCsvCell('a"b')).toBe('"a""b"')
    expect(encodeCsvCell('a\nb')).toBe('"a\nb"')
  })
})
