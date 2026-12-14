import { describe, expect, it } from 'vitest'
import {
  READING_TYPE_LABEL_KEY,
  effectiveReadingType,
  hasKanjiReadings,
  normalizeReadingKana,
  readingTypeFor,
} from './kanji-readings'
import type { CardReading } from '../types'

function reading(kana: string, type?: CardReading['type']): CardReading {
  return { id: kana, kana, transcription: '', type }
}

describe('kanji-readings', () => {
  it('нормализует катакану и пометки окуриганы', () => {
    expect(normalizeReadingKana('チョウ')).toBe('ちょう')
    expect(normalizeReadingKana('しら.べる')).toBe('しらべる')
    expect(normalizeReadingKana('-び')).toBe('び')
    expect(normalizeReadingKana(' ととの・う ')).toBe('ととのう')
  })

  it('определяет онное и кунное чтение', () => {
    expect(readingTypeFor('調', 'ちょう')).toBe('on')
    expect(readingTypeFor('調', 'チョウ')).toBe('on')
    expect(readingTypeFor('調', 'しらべる')).toBe('kun')
    expect(readingTypeFor('調', 'ととのえる')).toBe('kun')
    expect(readingTypeFor('日', 'にち')).toBe('on')
    expect(readingTypeFor('日', 'ひ')).toBe('kun')
  })

  it('возвращает undefined для неизвестного чтения или кандзи', () => {
    expect(readingTypeFor('調', 'にち')).toBeUndefined()
    expect(readingTypeFor('調', '')).toBeUndefined()
    expect(readingTypeFor('未知', 'ちょう')).toBeUndefined()
  })

  it('знает, есть ли кандзи в индексе', () => {
    expect(hasKanjiReadings('立')).toBe(true)
    expect(hasKanjiReadings('調')).toBe(true)
    expect(hasKanjiReadings('未知')).toBe(false)
    expect(hasKanjiReadings('')).toBe(false)
  })

  it('сохранённый тип важнее автоматического', () => {
    expect(effectiveReadingType('調', reading('ちょう'))).toBe('on')
    expect(effectiveReadingType('調', reading('ちょう', 'nanori'))).toBe(
      'nanori',
    )
  })

  it('даёт ключи локалей для всех типов', () => {
    expect(READING_TYPE_LABEL_KEY.on).toBe('kanjiForm.readingTypeOn')
    expect(READING_TYPE_LABEL_KEY.kun).toBe('kanjiForm.readingTypeKun')
    expect(READING_TYPE_LABEL_KEY.nanori).toBe('kanjiForm.readingTypeNanori')
  })
})
