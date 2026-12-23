import type { CardReading, KanjiReadingType } from '../../types'
import { toCyrillic } from '../../lib/cyrillic'
import {
  kanjiReadingsFor,
  normalizeReadingKana,
} from '../../lib/kanji-readings'
import { uid } from '../../lib/utils'
import { toRomaji } from 'wanakana'

export function emptyReading(): CardReading {
  return { id: uid('reading'), kana: '', transcription: '' }
}

export function transcribeReading(
  kana: string,
  transcription: 'romaji' | 'cyrillic',
): string {
  return transcription === 'cyrillic'
    ? toCyrillic(kana)
    : toRomaji(kana).toLowerCase()
}

export function readingsSignature(readings: CardReading[]): string {
  return readings
    .map((item) => `${item.kana}\u0000${item.type ?? ''}`)
    .join('\u0001')
}

/** Чтения кандзи из KANJIDIC2 для строк формы: он, кун, имя. */
export function kanjiReadingsForForm(
  kanji: string,
  transcription: 'romaji' | 'cyrillic',
): CardReading[] {
  const source = kanjiReadingsFor(kanji)
  const entries: Array<{ kana: string; type: KanjiReadingType }> = [
    ...(source.on ?? []).map((kana) => ({ kana, type: 'on' as const })),
    ...(source.kun ?? []).map((kana) => ({ kana, type: 'kun' as const })),
    ...(source.nanori ?? []).map((kana) => ({ kana, type: 'nanori' as const })),
  ]
  const seen = new Set<string>()
  const rows: CardReading[] = []
  for (const entry of entries) {
    const kana = normalizeReadingKana(entry.kana)
    if (!kana) continue
    const key = `${entry.type}\u0000${kana}`
    if (seen.has(key)) continue
    seen.add(key)
    rows.push({
      id: uid('reading'),
      kana,
      transcription: transcribeReading(kana, transcription),
      type: entry.type,
    })
  }
  return rows
}
