import { useEffect, useRef, useState } from 'react'
import type { Card, CardReading, KanjiReadingType } from '../../types'
import { isSingleKanji } from '../../lib/card-text'
import { convertKanaInput, finalizeKanaInput } from '../../lib/cyrillic-input'
import { readingTypeFor } from '../../lib/kanji-readings'
import { guessKanaMode, type KanaMode } from '../../lib/romaji'
import {
  emptyReading,
  kanjiReadingsForForm,
  readingsSignature,
  transcribeReading,
} from './readings'

interface CardFormReadingsOptions {
  card?: Card | null
  initialReadings?: CardReading[]
  isKanji: boolean
  front: string
  defaultTranscription: 'romaji' | 'cyrillic'
}

/** Состояние и действия блока чтений кандзи в форме карточки. */
export function useCardFormReadings({
  card,
  initialReadings,
  isKanji,
  front,
  defaultTranscription,
}: CardFormReadingsOptions) {
  const [readings, setReadings] = useState<CardReading[]>(() =>
    card?.readings.length
      ? card.readings
      : initialReadings?.length
        ? initialReadings
        : [emptyReading()],
  )
  const [readingModes, setReadingModes] = useState<Record<string, KanaMode>>({})
  const autoKanjiReadingsRef = useRef<{
    key: string
    readings: CardReading[]
  } | null>(null)

  useEffect(() => {
    if (card || !isKanji) return
    const kanji = front.trim()
    if (!isSingleKanji(kanji)) return
    const key = `${kanji}\u0000${defaultTranscription}`
    if (autoKanjiReadingsRef.current?.key === key) return

    const generated = kanjiReadingsForForm(kanji, defaultTranscription)
    const previous = autoKanjiReadingsRef.current
    const isBlank = readings.every(
      (item) =>
        !item.kana.trim() && !item.transcription.trim() && !item.type,
    )
    const isPreviousAuto =
      previous !== null &&
      previous.key !== key &&
      readingsSignature(readings) === readingsSignature(previous.readings)
    if (!isBlank && !isPreviousAuto) return

    if (generated.length === 0) {
      autoKanjiReadingsRef.current = { key, readings: [] }
      setReadings([emptyReading()])
      return
    }
    autoKanjiReadingsRef.current = { key, readings: generated }
    setReadings(generated)
  }, [card, isKanji, front, defaultTranscription, readings])

  const transcriptionFor = (kana: string) =>
    transcribeReading(kana, defaultTranscription)

  const updateReading = (id: string, patch: Partial<CardReading>) => {
    setReadings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  const changeReadingKana = (id: string, value: string) => {
    const kana = convertKanaInput(value, guessKanaMode(value, 'hiragana'))
    updateReading(id, {
      kana,
      transcription: transcriptionFor(kana),
      type: readingTypeFor(front.trim(), kana),
    })
  }

  const changeReadingType = (id: string, type?: KanjiReadingType) => {
    updateReading(id, { type })
  }

  const addReading = () => setReadings((prev) => [...prev, emptyReading()])

  const removeReading = (id: string) => {
    setReadingModes((current) => {
      if (!(id in current)) return current
      const next = { ...current }
      delete next[id]
      return next
    })
    setReadings((prev) =>
      prev.length > 1 ? prev.filter((item) => item.id !== id) : [emptyReading()],
    )
  }

  const resetRows = () => {
    autoKanjiReadingsRef.current = null
    setReadings([emptyReading()])
    setReadingModes({})
  }

  const cleanRows = () => {
    const cleanReadings = readings
      .map((item) => ({
        ...item,
        kana: finalizeKanaInput(
          item.kana,
          guessKanaMode(item.kana, 'hiragana'),
        ).trim(),
        transcription: item.transcription.trim(),
      }))
      .filter((item) => item.kana || item.transcription)
    return { cleanReadings }
  }

  return {
    readings,
    readingModes,
    setReadingModes,
    transcriptionFor,
    changeReadingKana,
    changeReadingType,
    addReading,
    removeReading,
    resetRows,
    cleanRows,
  }
}
