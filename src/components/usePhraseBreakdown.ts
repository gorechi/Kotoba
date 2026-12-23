import { useEffect, useState } from 'react'
import type { Card } from '../types'
import type { HintTranscription } from '../lib/analysis'
import {
  buildPhraseBreakdown,
  type PhraseBreakdownToken,
} from '../lib/phrase-breakdown'

export interface PhraseBreakdownState {
  tokens: PhraseBreakdownToken[]
  loading: boolean
}

const BREAKDOWN_DELAY_MS = 120

/**
 * Асинхронный разбор фразы для правой панели формы.
 * Не блокирует ввод: сначала короткая пауза, затем разбор с отменой
 * устаревшего запроса при следующем изменении текста.
 */
export function usePhraseBreakdown(
  text: string,
  cards: Card[],
  transcription: HintTranscription,
  preferredDeckId: string | undefined,
  enabled: boolean,
  excludeCardId?: string,
): PhraseBreakdownState {
  const value = enabled ? text.trim() : ''
  const [state, setState] = useState<{
    text: string
    tokens: PhraseBreakdownToken[]
  } | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!value) {
      setState(null)
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    const timer = window.setTimeout(() => {
      void buildPhraseBreakdown(value, cards, {
        transcription,
        preferredDeckId,
        excludeCardId,
      })
        .then((tokens) => {
          if (cancelled) return
          setState({ text: value, tokens })
          setLoading(false)
        })
        .catch(() => {
          if (cancelled) return
          setState({ text: value, tokens: [] })
          setLoading(false)
        })
    }, BREAKDOWN_DELAY_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [value, cards, transcription, preferredDeckId, excludeCardId])

  const ready = state?.text === value
  return {
    tokens: ready ? state.tokens : [],
    loading: Boolean(value) && (loading || !ready),
  }
}
