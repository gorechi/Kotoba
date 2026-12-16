import { normalizeReadingKana } from '../kanji-readings'
import { analyze } from './analyzer'
import {
  lookupDictionaryForm,
  normalizeKinds,
  type WordKind,
} from './template-match'

/** Словарная статья и часть речи слова без учёта чтения. */
export interface WordBaseIdentity {
  /** Словарная форма (лемма). */
  lemma: string
  /** Номер основной статьи JMdict. */
  entryId: number
  /** Все статьи, которые словарь связывает с этим написанием. */
  variantIds: number[]
  kinds: WordKind[]
  /** Написание уже является словарной формой. */
  exact: boolean
}

export interface WordIdentity extends WordBaseIdentity {
  /** Чтение леммы каной. */
  reading: string
}

const KANA_ONLY = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u

/** Словарная статья и часть речи для написанной формы. */
export async function lookupWordBase(
  value: string,
): Promise<WordBaseIdentity | null> {
  const found = await lookupDictionaryForm(value)
  if (!found) return null
  const variantIds = found.entry.variantIds.length
    ? found.entry.variantIds
    : [found.entry.id]
  return {
    lemma: found.base,
    entryId: found.entry.id,
    variantIds,
    kinds: normalizeKinds(
      found.forcedKind ? [found.forcedKind] : found.entry.kinds,
    ),
    exact: found.exact,
  }
}

/** Чтение словарной формы каной; для неизвестной разбору каны — само написание. */
export async function readingForWordBase(base: WordBaseIdentity): Promise<string> {
  try {
    const tokens = await analyze(base.lemma)
    const kana = normalizeReadingKana(
      tokens
        .filter((token) => token.reading)
        .map((token) => token.reading)
        .join(''),
    )
    if (kana) return kana
  } catch {
    /* Ниже остаётся запасной путь для кана-слова. */
  }
  return KANA_ONLY.test(base.lemma) ? normalizeReadingKana(base.lemma) : ''
}

/** Словарная статья, часть речи и чтение написанной формы. */
export async function lookupWordIdentity(
  value: string,
): Promise<WordIdentity | null> {
  const base = await lookupWordBase(value)
  if (!base) return null
  return { ...base, reading: await readingForWordBase(base) }
}

/** Нормализует кану чтения для сравнения карточек. */
export function normalizeWordReading(value: string | undefined): string {
  return normalizeReadingKana(value ?? '')
}
