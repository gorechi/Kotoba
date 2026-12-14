import readings from '../data/kanji-readings.json'
import type { CardReading, KanjiReadingType } from '../types'

type ReadingEntry = Partial<Record<KanjiReadingType, string[]>>
const KANJI_READINGS = readings as Record<string, ReadingEntry>

/** Приводит катакану к хирагане и убирает пометки окуриганы KANJIDIC2. */
export function normalizeReadingKana(value: string): string {
  return value
    .replace(/[\u30a1-\u30f6]/g, (char) =>
      String.fromCharCode(char.charCodeAt(0) - 0x60),
    )
    .replace(/[.\-\s・]/g, '')
    .trim()
}

/**
 * Определяет тип чтения по KANJIDIC2. Если чтение размечено и как онное,
 * и как кунное, возвращается онное — ручной выбор в форме важнее.
 */
export function readingTypeFor(
  kanji: string,
  reading: string,
): KanjiReadingType | undefined {
  const entry = KANJI_READINGS[kanji.trim()]
  if (!entry) return undefined
  const value = normalizeReadingKana(reading)
  if (!value) return undefined
  if (entry.on?.some((item) => normalizeReadingKana(item) === value)) {
    return 'on'
  }
  if (entry.kun?.some((item) => normalizeReadingKana(item) === value)) {
    return 'kun'
  }
  if (entry.nanori?.some((item) => normalizeReadingKana(item) === value)) {
    return 'nanori'
  }
  return undefined
}

/** Сохранённый тип важнее автоматического: пользователь мог поправить вручную. */
export function effectiveReadingType(
  kanji: string,
  reading: CardReading,
): KanjiReadingType | undefined {
  return reading.type ?? readingTypeFor(kanji, reading.kana)
}

/** Есть ли кандзи в индексе: если нет, чтение проверять нельзя. */
export function hasKanjiReadings(kanji: string): boolean {
  return Boolean(KANJI_READINGS[kanji.trim()])
}

/** Чтения иероглифа из KANJIDIC2 по типам. */
export function kanjiReadingsFor(
  kanji: string,
): Partial<Record<KanjiReadingType, string[]>> {
  const entry = KANJI_READINGS[kanji.trim()]
  if (!entry) return {}
  const result: Partial<Record<KanjiReadingType, string[]>> = {}
  if (entry.on?.length) result.on = [...entry.on]
  if (entry.kun?.length) result.kun = [...entry.kun]
  if (entry.nanori?.length) result.nanori = [...entry.nanori]
  return result
}

export const READING_TYPE_LABEL_KEY: Record<KanjiReadingType, string> = {
  on: 'kanjiForm.readingTypeOn',
  kun: 'kanjiForm.readingTypeKun',
  nanori: 'kanjiForm.readingTypeNanori',
}
