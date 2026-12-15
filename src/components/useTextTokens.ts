import { useEffect, useMemo, useState } from 'react'
import {
  fallbackTextTokens,
  peekCachedTextTokens,
  tokenizeText,
  type TextToken,
} from '../lib/analysis/text-tokens'

interface TokenState {
  text: string
  tokens: TextToken[]
}

/**
 * Асинхронная токенизация текста. Пока анализатор думает, отдаёт запасную
 * нарезку по Segmenter, чтобы текст не исчезал и не прыгал.
 */
export function useTextTokens(text: string): TextToken[] {
  const cached = peekCachedTextTokens(text)
  const fallback = useMemo(() => fallbackTextTokens(text), [text])
  const [state, setState] = useState<TokenState | null>(null)

  useEffect(() => {
    if (cached) return
    let cancelled = false
    void tokenizeText(text).then((tokens) => {
      if (cancelled) return
      setState({ text, tokens })
    })
    return () => {
      cancelled = true
    }
  }, [cached, text])

  if (state?.text === text) return state.tokens
  return cached ?? fallback
}
