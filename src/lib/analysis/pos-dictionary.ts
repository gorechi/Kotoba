import type { AdjectiveClass, VerbClass } from '../../types'
import {
  unpackDictionaryEntry,
  type DictionaryEntry,
} from './pos-dictionary-format'

type CoreMap = Record<string, number>
type VariantsMap = Record<string, number[]>

interface DictionaryData {
  core: CoreMap
  variants: VariantsMap
}

export interface DictionaryLookup extends DictionaryEntry {
  /** Номера статей для неоднозначного слова; для остальных — один номер. */
  variantIds: number[]
}

let dictionaryPromise: Promise<DictionaryData> | null = null

function loadDictionary(): Promise<DictionaryData> {
  if (!dictionaryPromise) {
    dictionaryPromise = Promise.all([
      import('../../data/dictionary/core.json?raw'),
      import('../../data/dictionary/variants.json?raw'),
    ]).then(([coreModule, variantsModule]) => ({
      core: JSON.parse(coreModule.default) as CoreMap,
      variants: JSON.parse(variantsModule.default) as VariantsMap,
    }))
  }
  return dictionaryPromise
}

/** Заранее загружает индекс, чтобы первый ввод не ждал. */
export async function preloadPosDictionary(): Promise<void> {
  await loadDictionary()
}

/** Ищет слово по написанию или чтению. */
export async function lookupDictionaryWord(
  word: string,
): Promise<DictionaryLookup | null> {
  const value = word.trim()
  if (!value) return null

  const { core, variants } = await loadDictionary()
  if (!Object.hasOwn(core, value)) return null

  const entry = unpackDictionaryEntry(core[value])
  return {
    ...entry,
    variantIds: variants[value] ?? [entry.id],
  }
}

/** Класс глагола из словаря, если он однозначен. */
export function dictionaryVerbClass(
  entry: DictionaryEntry,
): VerbClass | undefined {
  if (
    entry.verbClass === 'godan' ||
    entry.verbClass === 'ichidan' ||
    entry.verbClass === 'suru' ||
    entry.verbClass === 'kuru'
  ) {
    return entry.verbClass
  }
  return undefined
}

/** Класс прилагательного из словаря, если он однозначен. */
export function dictionaryAdjectiveClass(
  entry: DictionaryEntry,
): AdjectiveClass | undefined {
  if (entry.adjectiveClass === 'i' || entry.adjectiveClass === 'na') {
    return entry.adjectiveClass
  }
  return undefined
}
