import { useEffect, useState } from 'react'
import {
  isPosDictionaryLoaded,
  preloadPosDictionary,
} from '../lib/analysis/pos-dictionary'

/**
 * Сообщает, когда словарный индекс загружен и доступен синхронный поиск.
 * После загрузки вызывает перерисовку, чтобы пометки в тексте обновились.
 */
export function usePosDictionaryReady(): boolean {
  const [ready, setReady] = useState(isPosDictionaryLoaded)

  useEffect(() => {
    if (ready) return
    let cancelled = false
    void preloadPosDictionary()
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [ready])

  return ready
}
