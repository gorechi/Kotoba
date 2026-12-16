import { useEffect, useState } from 'react'
import type { DictionaryReading } from '../lib/analysis'
import { phraseReadingKana } from '../lib/phrase-reading'

/**
 * Подсказка чтения для фразы: одно чтение, собранное из токенов.
 * Пока токенизатор думает или фраза пустая, возвращает пустой список.
 */
export function usePhraseReading(
  text: string,
  enabled: boolean,
): DictionaryReading[] {
  const value = text.trim()
  const [state, setState] = useState<{
    text: string
    items: DictionaryReading[]
  } | null>(null)

  useEffect(() => {
    if (!enabled || !value) {
      setState(null)
      return
    }
    let cancelled = false
    void phraseReadingKana(value)
      .then((kana) => {
        if (cancelled) return
        setState({
          text: value,
          items: kana
            ? [{ kana, common: true, usuallyKana: false }]
            : [],
        })
      })
      .catch(() => {
        if (!cancelled) setState({ text: value, items: [] })
      })
    return () => {
      cancelled = true
    }
  }, [enabled, value])

  if (!enabled || state?.text !== value) return []
  return state.items
}
