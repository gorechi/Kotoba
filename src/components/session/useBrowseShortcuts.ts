import { useEffect } from 'react'

interface BrowseShortcutsOptions {
  enabled: boolean
  onClose: () => void
  onToggleAnswer: () => void
  onPrevious: () => void
  onNext: () => void
  onSpeak: () => void
}

/** Горячие клавиши свободного просмотра: стрелки, пробел, S, Esc. */
export function useBrowseShortcuts({
  enabled,
  onClose,
  onToggleAnswer,
  onPrevious,
  onNext,
  onSpeak,
}: BrowseShortcutsOptions) {
  useEffect(() => {
    if (!enabled) return undefined
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('.modal')) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (event.repeat) return

      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        onPrevious()
        return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        onNext()
        return
      }
      if (event.key === ' ' || event.key === 'Enter') {
        if (target?.closest?.('button')) return
        event.preventDefault()
        onToggleAnswer()
        return
      }
      if (event.key.toLowerCase() === 's') {
        event.preventDefault()
        onSpeak()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled, onClose, onNext, onPrevious, onSpeak, onToggleAnswer])
}
