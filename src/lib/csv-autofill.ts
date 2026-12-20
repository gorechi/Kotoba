import { toRomaji } from 'wanakana'
import type { AdjectiveClass, CardTemplate, VerbClass } from '../types'
import { analyzeWordHint } from './analysis/word-hint'
import { cardTemplateCapabilities } from './card-templates'
import { isKanaOnly } from './card-forms'
import { toCyrillic } from './cyrillic'
import { normalizeReadingKana } from './kanji-readings'
import { phraseReadingKana } from './phrase-reading'

export type CsvAutofillTranscription = 'romaji' | 'cyrillic'

export interface CsvAutofillInput {
  template: CardTemplate
  /** Основное написание из колонки front. */
  front: string
  /** Явно указанное написание кандзи для слово-подобных шаблонов. */
  kanjiForm?: string
  /** Явно указанное чтение для не-кандзи шаблонов. */
  reading?: string
  transcription: CsvAutofillTranscription
  enabled: boolean
}

export interface CsvRowAutofill {
  reading?: string
  kanaForm?: string
  kanjiForm?: string
  verbClass?: VerbClass
  adjectiveClass?: AdjectiveClass
}

const VERB_CLASSES: VerbClass[] = ['godan', 'ichidan', 'suru', 'kuru']
const ADJECTIVE_CLASSES: AdjectiveClass[] = ['i', 'na']

function transcribeKana(
  kana: string,
  transcription: CsvAutofillTranscription,
): string {
  if (!kana) return ''
  return transcription === 'cyrillic'
    ? toCyrillic(kana)
    : toRomaji(kana).toLowerCase()
}

/**
 * Подбирает недостающие чтения и формы строки CSV.
 * Никогда не возвращает значение для уже явно заполненного поля;
 * для неизвестных слов оставляет поля пустыми.
 */
export async function resolveCsvAutofill(
  input: CsvAutofillInput,
): Promise<CsvRowAutofill> {
  if (!input.enabled) return {}

  const template = input.template
  const capabilities = cardTemplateCapabilities(template)
  const front = input.front.trim()
  if (!front) return {}

  if (template === 'kanji') return {}

  if (template === 'kana') {
    if (input.reading?.trim()) return {}
    if (!isKanaOnly(front)) return {}
    const reading = transcribeKana(
      normalizeReadingKana(front),
      input.transcription,
    )
    return reading ? { reading } : {}
  }

  if (capabilities.script === 'phrase') {
    if (input.reading?.trim()) return {}
    let kana = ''
    try {
      kana = await phraseReadingKana(front)
    } catch {
      kana = ''
    }
    if (!kana) {
      const fallback = normalizeReadingKana(front)
      kana = isKanaOnly(front) ? fallback : ''
    }
    if (!kana) return {}
    const reading = transcribeKana(kana, input.transcription)
    return reading ? { reading } : {}
  }

  if (capabilities.script !== 'word') return {}

  const rawKanji = (input.kanjiForm ?? '').trim()
  const rawFrontKana = isKanaOnly(front)
  const target = rawKanji || front
  const explicitKanaWriting = rawFrontKana && Boolean(rawKanji)
  const explicitReading = input.reading?.trim() ?? ''
  const needsReading = !explicitReading
  const needsKanjiForm = !rawKanji && !rawFrontKana
  const needsKanaForm = !explicitKanaWriting && !isKanaOnly(target)
  const needsClass =
    capabilities.forms === 'verb' || capabilities.forms === 'adjective'

  const result: CsvRowAutofill = {}

  let kanaReading = ''
  let hint: Awaited<ReturnType<typeof analyzeWordHint>> | null = null
  if (needsReading || needsKanjiForm || needsKanaForm || needsClass) {
    try {
      hint = await analyzeWordHint(target, 0, target.length, {
        transcription: input.transcription,
        expandFragment: false,
      })
    } catch {
      hint = null
    }
    if (hint?.status === 'found') {
      kanaReading = normalizeReadingKana(
        hint.formReading?.kana ?? hint.lemmaReading?.kana ?? '',
      )
    }
  }

  if (needsReading) {
    if (kanaReading) {
      result.reading = transcribeKana(kanaReading, input.transcription)
    } else if (rawFrontKana) {
      const fallback = transcribeKana(
        normalizeReadingKana(front),
        input.transcription,
      )
      if (fallback) result.reading = fallback
    }
  }

  if (needsKanaForm && kanaReading && !isKanaOnly(front)) {
    result.kanaForm = kanaReading
  }

  if (needsKanjiForm) {
    result.kanjiForm = front
  }

  if (
    template === 'verb' &&
    hint?.status === 'found' &&
    hint.verbClass &&
    VERB_CLASSES.includes(hint.verbClass as VerbClass)
  ) {
    result.verbClass = hint.verbClass as VerbClass
  }

  if (
    template === 'adjective' &&
    hint?.status === 'found' &&
    hint.adjectiveClass &&
    ADJECTIVE_CLASSES.includes(hint.adjectiveClass as AdjectiveClass)
  ) {
    result.adjectiveClass = hint.adjectiveClass as AdjectiveClass
  }

  return result
}
