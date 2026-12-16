import { useEffect, useState } from 'react'
import type { Card } from '../types'
import {
  hasJapaneseText,
  searchCardsMorphology,
  type CardMorphologySearchResult,
} from '../lib/morphology-search'

/**
 * Морфологические совпадения по карточкам для текущего запроса.
 * Пока результат не готов или запрос не японский, возвращает null —
 * интерфейс продолжает работать с обычным поиском по подстроке.
 */
export function useCardMorphology(
  cards: Card[],
  query: string,
): CardMorphologySearchResult | null {
  const trimmed = query.trim()
  const [state, setState] = useState<{
    query: string
    result: CardMorphologySearchResult
  } | null>(null)

  useEffect(() => {
    if (!trimmed || !hasJapaneseText(trimmed)) {
      setState(null)
      return
    }
    let cancelled = false
    void searchCardsMorphology(cards, trimmed)
      .then((result) => {
        if (!cancelled) setState({ query: trimmed, result })
      })
      .catch(() => {
        if (!cancelled) {
          setState({
            query: trimmed,
            result: { active: false, matches: new Map() },
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [cards, trimmed])

  return state?.query === trimmed ? state.result : null
}
