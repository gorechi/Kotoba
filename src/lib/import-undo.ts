import { useSyncExternalStore } from 'react'
import type { AppData } from '../types'

/**
 * Снимок данных до последнего импорта. Живёт в модуле, чтобы отменить
 * импорт можно было и после перехода на другую страницу или вкладку.
 * Хранится только один снимок текущей сессии — после отмены он очищается.
 */
let importSnapshot: AppData | null = null
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

export function getImportSnapshot(): AppData | null {
  return importSnapshot
}

export function setImportSnapshot(snapshot: AppData): void {
  importSnapshot = snapshot
  emit()
}

export function clearImportSnapshot(): void {
  if (importSnapshot === null) return
  importSnapshot = null
  emit()
}

/** Возвращает снимок для отката и сразу очищает его, чтобы не откатить дважды. */
export function takeImportSnapshot(): AppData | null {
  const snapshot = importSnapshot
  if (snapshot === null) return null
  importSnapshot = null
  emit()
  return snapshot
}

export function subscribeImportSnapshot(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useImportSnapshot(): AppData | null {
  return useSyncExternalStore(
    subscribeImportSnapshot,
    getImportSnapshot,
    getImportSnapshot,
  )
}
