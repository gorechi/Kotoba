import { useEffect } from 'react'
import type { Rating } from '../../types'

interface SessionShortcutsOptions {
  finished: boolean
  revealed: boolean
  /** Ответ введён и проверен: Enter/Space идут дальше, 1–4 меняют оценку. */
  checked?: boolean
  mnemonicEditing: boolean
  mnemonicOpen: boolean
  canUndo: boolean
  /** Отключить клавиши, пока открыт другой диалог. */
  disabled?: boolean
  onClose: () => void
  onUndo: () => void
  onToggleAnswer: () => void
  onNext?: () => void
  onCancelMnemonic: () => void
  onCloseMnemonic: () => void
  onSpeak: () => void
  onRate: (rating: Rating) => void
}

const RATING_KEYS: Record<string, Rating> = {
  '1': 'again',
  '2': 'hard',
  '3': 'good',
  '4': 'easy',
}

/** Глобальные горячие клавиши сессии: Space, 1–4, Ctrl+Z, Esc. */
export function useSessionShortcuts({
  finished,
  revealed,
  checked = false,
  mnemonicEditing,
  mnemonicOpen,
  canUndo,
  disabled = false,
  onClose,
  onUndo,
  onToggleAnswer,
  onNext,
  onCancelMnemonic,
  onCloseMnemonic,
  onSpeak,
  onRate,
}: SessionShortcutsOptions) {
  useEffect(() => {
    if (disabled) return undefined
    const onKey = (event: KeyboardEvent) => {
      // Пока открыт диалог, клавишами управляет только он.
      if (document.querySelector('.modal')) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }
      if (event.repeat) return

      if (event.key === 'Escape') {
        event.preventDefault()
        if (mnemonicEditing) {
          onCancelMnemonic()
          return
        }
        if (mnemonicOpen) {
          onCloseMnemonic()
          return
        }
        onClose()
        return
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        (event.code === 'KeyZ' || event.key.toLowerCase() === 'z')
      ) {
        if (!canUndo) return
        event.preventDefault()
        onUndo()
        return
      }

      if (finished) return
      if (event.key === ' ' || event.key === 'Enter') {
        if (target?.closest('button')) return
        event.preventDefault()
        if (checked && onNext) onNext()
        else onToggleAnswer()
        return
      }

      if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault()
        onSpeak()
        return
      }

      if (!revealed && !checked) return
      const rating = RATING_KEYS[event.key]
      if (rating) {
        event.preventDefault()
        onRate(rating)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [
    canUndo,
    checked,
    disabled,
    finished,
    mnemonicEditing,
    mnemonicOpen,
    onCancelMnemonic,
    onClose,
    onCloseMnemonic,
    onNext,
    onRate,
    onSpeak,
    onToggleAnswer,
    onUndo,
    revealed,
  ])
}
