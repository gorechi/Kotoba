import type { AdjectiveClass, VerbClass } from '../../types'
import {
  unpackDictionaryEntry,
  type DictionaryEntry,
} from './pos-dictionary-format'

type CoreMap = Record<string, number>
type VariantsMap = Record<string, number[]>
type PackedReadingsMap = Record<string, Array<[string, number]>>

interface DictionaryData {
  core: CoreMap
  variants: VariantsMap
}

export interface DictionaryLookup extends DictionaryEntry {
  /** Номера статей для неоднозначного слова; для остальных — один номер. */
  variantIds: number[]
}

/** Одно словарное чтение статьи. */
export interface DictionaryReading {
  kana: string
  /** Частотная форма по данным JMdict. */
  common: boolean
  /** Слово обычно пишется каной. */
  usuallyKana: boolean
}

let dictionaryPromise: Promise<DictionaryData> | null = null
let loadedDictionary: DictionaryData | null = null
let readingsPromise: Promise<PackedReadingsMap> | null = null
let loadedReadings: PackedReadingsMap | null = null
const HAS_KANJI = /\p{Script=Han}/u

function lookupIn(data: DictionaryData, word: string): DictionaryLookup | null {
  const value = word.trim()
  if (!value) return null

  const { core, variants } = data
  if (!Object.hasOwn(core, value)) return null

  const entry = unpackDictionaryEntry(core[value])
  return {
    ...entry,
    variantIds: variants[value] ?? [entry.id],
  }
}

function loadDictionary(): Promise<DictionaryData> {
  if (!dictionaryPromise) {
    dictionaryPromise = Promise.all([
      import('../../data/dictionary/core.json?raw'),
      import('../../data/dictionary/variants.json?raw'),
    ]).then(([coreModule, variantsModule]) => {
      const data = {
        core: JSON.parse(coreModule.default) as CoreMap,
        variants: JSON.parse(variantsModule.default) as VariantsMap,
      }
      loadedDictionary = data
      return data
    })
  }
  return dictionaryPromise
}

function loadReadings(): Promise<PackedReadingsMap> {
  if (!readingsPromise) {
    readingsPromise = import('../../data/dictionary/readings.json?raw').then(
      (module) => {
        const data = JSON.parse(module.default) as PackedReadingsMap
        loadedReadings = data
        return data
      },
    )
  }
  return readingsPromise
}

/** Заранее загружает индекс, чтобы первый ввод не ждал. */
export async function preloadPosDictionary(): Promise<void> {
  await loadDictionary()
}

/** Загружен ли индекс: синхронный путь доступен только после загрузки. */
export function isPosDictionaryLoaded(): boolean {
  return loadedDictionary !== null
}

/** Синхронный поиск для уже загруженного индекса. */
export function lookupDictionaryWordSync(word: string): DictionaryLookup | null {
  return loadedDictionary ? lookupIn(loadedDictionary, word) : null
}

/** Ищет слово по написанию или чтению. */
export async function lookupDictionaryWord(
  word: string,
): Promise<DictionaryLookup | null> {
  return lookupIn(await loadDictionary(), word)
}

function readingsIn(
  data: DictionaryData,
  readings: PackedReadingsMap,
  word: string,
): DictionaryReading[] {
  const value = word.trim()
  if (!value) return []
  const { core, variants } = data
  if (!Object.hasOwn(core, value)) return []

  const entry = unpackDictionaryEntry(core[value])
  const variantIds = variants[value] ?? [entry.id]
  const kanjiWord = HAS_KANJI.test(value)
  const merged = new Map<
    string,
    { kana: string; common: boolean; index: number }
  >()
  let index = 0

  for (const id of variantIds) {
    const forms = readings[String(id)]
    if (!forms) continue
    for (const [kana, commonFlag] of forms) {
      if (!kana) continue
      // Для кана-слова подсказываем только само написание, а не чтения
      // омонимичных статей с кандзи.
      if (!kanjiWord && kana !== value) continue
      const common = commonFlag === 1
      const existing = merged.get(kana)
      if (!existing) {
        merged.set(kana, { kana, common, index })
        index += 1
      } else if (common) {
        existing.common = true
      }
    }
  }

  return [...merged.values()]
    .sort(
      (a, b) =>
        Number(b.common) - Number(a.common) || a.index - b.index,
    )
    .map(({ kana, common }) => ({
      kana,
      common,
      usuallyKana: entry.usuallyKana,
    }))
}

/** Словарные чтения слова; частотные идут первыми. */
export async function lookupDictionaryReadings(
  word: string,
): Promise<DictionaryReading[]> {
  const [data, readings] = await Promise.all([loadDictionary(), loadReadings()])
  return readingsIn(data, readings, word)
}

/** Синхронные чтения, если индекс и readings.json уже загружены. */
export function lookupDictionaryReadingsSync(word: string): DictionaryReading[] {
  if (!loadedDictionary || !loadedReadings) return []
  return readingsIn(loadedDictionary, loadedReadings, word)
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
