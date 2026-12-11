/**
 * Формат упакованной словарной статьи.
 *
 * Одно число хранит:
 * - вид слова (существительное, глагол, прилагательное и т.д.);
 * - класс глагола или прилагательного;
 * - признаки: частотная форма, обычно каной, переходность;
 * - пометки вроде «устаревшее», «редкое», «разговорное»;
 * - номер основной статьи JMdict.
 *
 * Раскладка (младшие биты слева):
 *   0–5   виды слова;
 *   6–8   класс глагола;
 *   9–10  класс прилагательного;
 *   11    частотная форма;
 *   12    обычно пишется каной;
 *   13    переходный глагол;
 *   14    непереходный глагол;
 *   15–28 пометки (14 штук);
 *   29–52 номер статьи (24 бита, хранится в младших 24 битах числа).
 *
 * Число остаётся безопасным целым: максимум 2^53 − 1.
 */
export const KIND_BITS = {
  noun: 1 << 0,
  verb: 1 << 1,
  adjective: 1 << 2,
  naAdjective: 1 << 3,
  adverb: 1 << 4,
  other: 1 << 5,
} as const

export type DictionaryWordKind = keyof typeof KIND_BITS

export const KIND_ORDER: DictionaryWordKind[] = [
  'noun',
  'verb',
  'adjective',
  'naAdjective',
  'adverb',
  'other',
]

export const VERB_CLASS_VALUES = [
  null,
  'godan',
  'ichidan',
  'suru',
  'kuru',
  'irregular',
  'mixed',
] as const

export type DictionaryVerbClass = Exclude<
  (typeof VERB_CLASS_VALUES)[number],
  null
>

export const ADJECTIVE_CLASS_VALUES = [null, 'i', 'na', 'mixed'] as const

export type DictionaryAdjectiveClass = Exclude<
  (typeof ADJECTIVE_CLASS_VALUES)[number],
  null
>

export const MISC_FLAGS = [
  'arch',
  'rare',
  'col',
  'sl',
  'vulg',
  'obs',
  'dated',
  'hist',
  'hon',
  'pol',
  'derog',
  'net-sl',
  'joc',
  'poem',
] as const

export type DictionaryMiscFlag = (typeof MISC_FLAGS)[number]

const FLAG_COMMON = 1 << 0
const FLAG_UK = 1 << 1
const FLAG_TRANSITIVE = 1 << 2
const FLAG_INTRANSITIVE = 1 << 3
const MISC_SHIFT = 4
const FLAGS_MASK = (1 << 18) - 1

export const ID_SHIFT = 24
export const ID_MASK = 2 ** ID_SHIFT - 1

export interface DictionaryEntry {
  /** Номер основной статьи JMdict. */
  id: number
  kinds: DictionaryWordKind[]
  verbClass: DictionaryVerbClass | null
  adjectiveClass: DictionaryAdjectiveClass | null
  common: boolean
  usuallyKana: boolean
  transitive: boolean
  intransitive: boolean
  misc: DictionaryMiscFlag[]
}

/**
 * Распаковывает число из core.json.
 * Бросает ошибку, если данные повреждены или выходят за безопасный диапазон.
 */
export function unpackDictionaryEntry(packed: number): DictionaryEntry {
  if (!Number.isSafeInteger(packed) || packed < 0) {
    throw new Error(`Invalid packed dictionary entry: ${packed}`)
  }

  const id = packed % 2 ** ID_SHIFT
  if (id <= 0) {
    throw new Error(`Invalid dictionary entry id: ${id}`)
  }

  const core = Math.floor(packed / 2 ** ID_SHIFT)
  const kinds = KIND_ORDER.filter((kind) => (core & KIND_BITS[kind]) !== 0)
  if (kinds.length === 0) {
    throw new Error(`Dictionary entry ${id} has no word kind`)
  }

  const verbClass = VERB_CLASS_VALUES[(core >> 6) & 0b111]
  const adjectiveClass = ADJECTIVE_CLASS_VALUES[(core >> 9) & 0b11]
  const flags = (core >> 11) & FLAGS_MASK

  return {
    id,
    kinds,
    verbClass,
    adjectiveClass,
    common: (flags & FLAG_COMMON) !== 0,
    usuallyKana: (flags & FLAG_UK) !== 0,
    transitive: (flags & FLAG_TRANSITIVE) !== 0,
    intransitive: (flags & FLAG_INTRANSITIVE) !== 0,
    misc: MISC_FLAGS.filter(
      (_, index) => (flags & (1 << (MISC_SHIFT + index))) !== 0,
    ),
  }
}
