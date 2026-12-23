import { describe, expect, it } from 'vitest'
import {
  emptyReading,
  kanjiReadingsForForm,
  readingsSignature,
  transcribeReading,
} from './readings'

describe('card-form readings helpers', () => {
  it('создаёт пустое чтение с уникальным id', () => {
    const first = emptyReading()
    const second = emptyReading()
    expect(first).toMatchObject({ kana: '', transcription: '' })
    expect(first.id).toMatch(/^reading-/)
    expect(first.id).not.toBe(second.id)
  })

  it('транскрибирует кану ромадзи и кириллицей', () => {
    expect(transcribeReading('みず', 'romaji')).toBe('mizu')
    expect(transcribeReading('みず', 'cyrillic')).toBe('ми-дзу')
  })

  it('различает изменения каны и типа в подписи чтений', () => {
    const base = [{ id: 'r1', kana: 'すい', transcription: 'sui', type: 'on' as const }]
    expect(readingsSignature(base)).toBe(
      readingsSignature([{ ...base[0], id: 'other' }]),
    )
    expect(readingsSignature(base)).not.toBe(
      readingsSignature([{ ...base[0], type: 'kun' }]),
    )
    expect(readingsSignature(base)).not.toBe(
      readingsSignature([{ ...base[0], kana: 'みず' }]),
    )
  })

  it('подставляет чтения кандзи из KANJIDIC2 с типами', () => {
    const rows = kanjiReadingsForForm('水', 'romaji')
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kana: 'すい',
          transcription: 'sui',
          type: 'on',
        }),
        expect.objectContaining({
          kana: 'みず',
          transcription: 'mizu',
          type: 'kun',
        }),
      ]),
    )
    expect(kanjiReadingsForForm('', 'romaji')).toEqual([])
  })
})
