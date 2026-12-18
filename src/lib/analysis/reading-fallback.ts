import type { DictionaryReading } from './pos-dictionary'
import { analyzeWordHint } from './word-hint'

/**
 * Чтение формы, у которой нет отдельной статьи в словаре:
 * например, «優しさ» (優しい + суффикс さ) или спрягаемая форма.
 * Берём чтение формы из разбора, только если анализатор восстановил
 * другую словарную лемму; иначе слово считается неизвестным.
 */
export async function lookupDerivedReading(
  word: string,
): Promise<DictionaryReading[]> {
  const value = word.trim()
  if (!value) return []
  try {
    const hint = await analyzeWordHint(value, 0, value.length, {
      transcription: 'romaji',
      expandFragment: false,
    })
    if (hint.status !== 'found' || hint.lemma === hint.surface) return []
    const kana = hint.formReading?.kana
    if (!kana) return []
    return [{ kana, common: false, usuallyKana: false }]
  } catch {
    return []
  }
}
