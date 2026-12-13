import { useState } from 'react'
import type { TextDocument } from '../types'

/**
 * Открытый текст для читалки. Состояние живёт на странице: уход со страницы
 * закрывает чтение, а сам текст всегда берётся из актуальных данных.
 */
export function useOpenText(texts: TextDocument[]) {
  const [openTextId, setOpenTextId] = useState<string | null>(null)
  const openText = openTextId
    ? texts.find((text) => text.id === openTextId)
    : undefined

  return { openText, openTextId, setOpenTextId }
}
