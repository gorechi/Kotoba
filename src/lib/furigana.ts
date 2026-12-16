import type { Card, FuriganaMode } from '../types'
import { lookupDictionaryReadingsSync } from './analysis/pos-dictionary'
import type { TextToken } from './analysis/text-tokens'
import { cardKanaSurface } from './card-display'
import { isKanjiTemplate, isWordLikeTemplate } from './card-templates'
import { normalizeReadingKana } from './kanji-readings'

const HAS_KANJI = /[\p{Script=Han}々]/u
const KANA_CHAR = /[\p{Script=Hiragana}\p{Script=Katakana}ー]/u

export interface FuriganaSegment {
  text: string
  /** Чтение только у кандзи-части. */
  reading?: string
}

export function containsKanji(value: string): boolean {
  return HAS_KANJI.test(value)
}

export function normalizeFuriganaReading(value: string): string {
  return normalizeReadingKana(value)
}

/** Можно ли сейчас показывать фуригану в выбранном режиме. */
export function furiganaVisible(mode: FuriganaMode, revealed: boolean): boolean {
  return mode === 'always' || (mode === 'button' && revealed)
}

type PartKind = 'kanji' | 'kana' | 'other'

function partKind(char: string): PartKind {
  if (HAS_KANJI.test(char)) return 'kanji'
  if (KANA_CHAR.test(char)) return 'kana'
  return 'other'
}

function splitParts(surface: string): { text: string; kind: PartKind }[] {
  const parts: { text: string; kind: PartKind }[] = []
  for (const char of surface) {
    const kind = partKind(char)
    const last = parts.at(-1)
    if (last && last.kind === kind && kind !== 'other') {
      last.text += char
    } else if (last && last.kind === 'other' && kind === 'other') {
      last.text += char
    } else {
      parts.push({ text: char, kind })
    }
  }
  return parts
}

/**
 * Раскладывает чтение слова по кандзи-частям.
 *
 * Кана в написании служит якорем: чтение перед ней относится к предыдущей
 * кандзи-части. Если якоря не сходятся с чтением, возвращает null — тогда
 * чтение показывается рядом, а не над кандзи.
 */
export function buildFurigana(
  surface: string,
  reading: string,
): FuriganaSegment[] | null {
  const text = surface.trim()
  const kanaReading = normalizeFuriganaReading(reading)
  if (!text || !kanaReading || !containsKanji(text)) return null

  const parts = splitParts(text)
  const result: FuriganaSegment[] = []
  let readingPos = 0
  let pending: FuriganaSegment | null = null
  let pendingStart = 0

  for (const part of parts) {
    if (part.kind === 'kanji') {
      if (pending) return null
      pending = { text: part.text }
      pendingStart = readingPos
      result.push(pending)
      continue
    }
    if (part.kind === 'other') {
      result.push({ text: part.text })
      continue
    }

    const anchor = normalizeFuriganaReading(part.text)
    if (!anchor) return null
    const index = kanaReading.indexOf(anchor, readingPos)
    if (index < 0) return null
    if (pending) {
      const segmentReading = kanaReading.slice(pendingStart, index)
      if (!segmentReading) return null
      pending.reading = segmentReading
      pending = null
    } else if (index !== readingPos) {
      return null
    }
    readingPos = index + anchor.length
    result.push({ text: part.text })
  }

  if (pending) {
    const segmentReading = kanaReading.slice(pendingStart)
    if (!segmentReading) return null
    pending.reading = segmentReading
    readingPos = kanaReading.length
  }
  if (readingPos !== kanaReading.length) return null
  return result
}

/** Чтение для фуриганы на фронте карточки. */
export function furiganaReadingForCard(
  card: Card,
  surface?: string,
): string {
  const text =
    surface?.trim() ||
    card.kanjiForm?.trim() ||
    card.front.trim()
  if (!containsKanji(text)) return ''

  if (isKanjiTemplate(card.template)) {
    const reading = card.readings.find((item) => item.kana.trim())?.kana
    if (reading) return normalizeFuriganaReading(reading)
  } else if (isWordLikeTemplate(card.template)) {
    const kanaForm = cardKanaSurface(card)
    if (kanaForm && KANA_CHAR.test(kanaForm)) {
      return normalizeFuriganaReading(kanaForm)
    }
    if (card.reading && KANA_CHAR.test(card.reading)) {
      return normalizeFuriganaReading(card.reading)
    }
  } else {
    return ''
  }

  const fallback = lookupDictionaryReadingsSync(text)[0]?.kana
  return fallback ? normalizeFuriganaReading(fallback) : ''
}

/** Чтение для фуриганы у токена произвольного текста. */
export function furiganaReadingForToken(token: TextToken): string {
  if (token.kind !== 'word' || !containsKanji(token.surface)) return ''
  if (token.reading) return normalizeFuriganaReading(token.reading)
  const fallback = lookupDictionaryReadingsSync(token.base || token.surface)[0]?.kana
  return fallback ? normalizeFuriganaReading(fallback) : ''
}
