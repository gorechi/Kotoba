import { useEffect, useState } from 'react'
import {
  lookupDerivedReading,
  lookupDictionaryReadings,
  type DictionaryReading,
} from '../lib/analysis'

const HAS_KANJI = /\p{Script=Han}/u

/**
 * Подсказки чтений из словаря для слова с кандзи.
 * Не меняет поля сама: пользователь выбирает чтение в форме карточки.
 */
export function useReadingSuggestions(word: string): DictionaryReading[] {
  const value = word.trim()
  const active = Boolean(value) && HAS_KANJI.test(value)
  const [state, setState] = useState<{
    word: string
    items: DictionaryReading[]
  } | null>(null)

  useEffect(() => {
    if (!active) {
      setState(null)
      return
    }
    let cancelled = false
    void (async () => {
      let items: DictionaryReading[] = []
      try {
        items = await lookupDictionaryReadings(value)
      } catch {
        items = []
      }
      if (cancelled) return
      if (items.length === 0) {
        try {
          items = await lookupDerivedReading(value)
        } catch {
          items = []
        }
      }
      if (!cancelled) setState({ word: value, items })
    })()
    return () => {
      cancelled = true
    }
  }, [active, value])

  if (!active) return []
  return state?.word === value ? state.items : []
}
