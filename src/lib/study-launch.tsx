import { createContext, useContext } from 'react'
import type { StudyMode } from '../types'

/** Запуск сессии из слов с кандзи; возвращает false, если учить нечего. */
export type KanjiWordsStudyLauncher = (kanji: string, mode: StudyMode) => boolean

const KanjiStudyContext = createContext<KanjiWordsStudyLauncher | null>(null)

export const KanjiStudyProvider = KanjiStudyContext.Provider

export function useKanjiWordsStudy(): KanjiWordsStudyLauncher | null {
  return useContext(KanjiStudyContext)
}
