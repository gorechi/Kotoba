import { describe, expect, it } from 'vitest'
import {
  countRowsForBytes,
  hashString,
  mergeReadings,
  mergeUniqueValues,
  parseEnum,
  parseFormOverrides,
  parseTags,
  truncate,
  type ImportFileSettings,
} from './csv-import-utils'

describe('csv-import-utils: разбор значений', () => {
  it('разбирает теги и убирает пустые и повторяющиеся', () => {
    expect(parseTags(' N5, вода; вода | еда\n')).toEqual([
      'N5',
      'вода',
      'еда',
    ])
    expect(parseTags('')).toEqual([])
  })

  it('проверяет enum-значения', () => {
    expect(parseEnum(' Godan ', ['godan', 'ichidan'])).toEqual({
      value: 'godan',
      invalid: false,
    })
    expect(parseEnum('unknown', ['godan', 'ichidan'])).toEqual({
      invalid: true,
    })
    expect(parseEnum('', ['godan'])).toEqual({ invalid: false })
  })

  it('разбирает ручные формы и пропускает неизвестные ключи', () => {
    expect(
      parseFormOverrides('te=て; ta: た; bad=нет; te=', ['te', 'ta']),
    ).toEqual({ te: 'て', ta: 'た' })
    expect(parseFormOverrides('bad=1', ['te'])).toBeUndefined()
  })
})

describe('csv-import-utils: чтения и строки', () => {
  it('объединяет чтения по кане и дополняет пустые поля', () => {
    const existing = [
      { id: 'r1', kana: 'スイ', transcription: '', type: 'on' as const },
      { id: 'r2', kana: '', transcription: 'mizu', type: undefined },
    ]
    const imported = [
      { id: 'i1', kana: 'すい', transcription: 'sui', type: 'kun' as const },
      { id: 'i2', kana: '', transcription: 'mizu', type: 'kun' as const },
      { id: 'i3', kana: 'みず', transcription: 'mizu', type: 'kun' as const },
    ]

    const merged = mergeReadings(existing, imported)

    expect(merged).toHaveLength(3)
    expect(merged[0]).toMatchObject({
      kana: 'スイ',
      transcription: 'sui',
      type: 'on',
    })
    expect(merged[1]).toMatchObject({
      transcription: 'mizu',
      type: 'kun',
    })
    expect(merged[2].kana).toBe('みず')
  })

  it('объединяет уникальные значения и считает хэш с длиной', () => {
    expect(mergeUniqueValues(['a', 'b'], ['b', 'c'])).toEqual(['a', 'b', 'c'])
    expect(hashString('abc')).toBe(hashString('abc'))
    expect(hashString('abc')).not.toBe(hashString('abcd'))
    expect(hashString('abc')).toMatch(/^3:/)
  })

  it('обрезает длинный текст по границе и не трогает короткий', () => {
    expect(truncate('abcdef', 4)).toBe('abc…')
    expect(truncate('abc', 4)).toBe('abc')
  })

  it('считает непустые строки с учётом заголовка и разделителя', () => {
    const bytes = new TextEncoder().encode('front;meaning\n水;вода\n\n火;огонь\n')
    const settings: ImportFileSettings = {
      template: 'word',
      encodingMode: 'utf-8',
      delimiterMode: ';',
      hasHeader: true,
      autofillEnabled: false,
    }

    expect(countRowsForBytes(bytes, settings)).toBe(2)
    expect(countRowsForBytes(bytes, { ...settings, hasHeader: false })).toBe(3)
    expect(countRowsForBytes(new Uint8Array(), settings)).toBe(0)
  })
})
