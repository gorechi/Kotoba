import { toHiragana, toRomaji } from 'wanakana'
import type { Card } from '../types'
import { cardKanaSurface, cardKanjiSurface } from './card-display'
import { toCyrillic } from './cyrillic'
import { convertCyrillicInput } from './cyrillic-input'

export type AnswerCheckResult = 'correct' | 'almost' | 'wrong'

export interface AnswerTarget {
  raw: string
  display: string
  forms: string[]
}

export interface AnswerDiffSegment {
  text: string
  mismatch: boolean
}

const MACRONS: Record<string, string> = {
  ā: 'aa',
  ī: 'ii',
  ū: 'uu',
  ē: 'ee',
  ō: 'oo',
  â: 'aa',
  î: 'ii',
  û: 'uu',
  ê: 'ee',
  ô: 'oo',
}

const A_VOWEL = 'あかさたなはまやらわがざだばぱゃ'
const I_VOWEL = 'いきしちにひみりぎじぢびぴ'
const U_VOWEL = 'うくすつぬふむゆるぐずづぶぷゅ'
const E_VOWEL = 'えけせてねへめれげぜでべぺぇ'
const O_VOWEL = 'おこそとのほもよろをごぞどぼぽょ'

function vowelKanaFor(char: string): string | null {
  if (A_VOWEL.includes(char)) return 'あ'
  if (I_VOWEL.includes(char)) return 'い'
  if (U_VOWEL.includes(char)) return 'う'
  if (E_VOWEL.includes(char)) return 'え'
  if (O_VOWEL.includes(char)) return 'お'
  return null
}

function expandLongVowelMarks(value: string): string {
  let result = ''
  for (const char of value) {
    if (char !== 'ー') {
      result += char
      continue
    }
    const previous = [...result].pop() ?? ''
    result += vowelKanaFor(previous) ?? char
  }
  return result
}

/** Приводит ромадзи/кириллицу/кану к хирагане для сравнения и показа. */
function toAnswerKana(value: string): string {
  const cleaned = value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return ''
  const withMacrons = cleaned.replace(/[āīūēōâîûêô]/g, (char) => MACRONS[char] ?? char)
  const withKana = convertCyrillicInput(withMacrons, 'hiragana')
  const withRomajiN = withKana.replace(/nn/g, "n'n")
  return toHiragana(withRomajiN, { convertLongVowelMark: false })
    .replace(/\s+/g, ' ')
    .trim()
}

function canonicalizeKana(kana: string): string {
  return expandLongVowelMarks(kana)
    .replace(/([おこそとのほもよろをごぞどぼぽょ])う/g, '$1お')
    .replace(/([えけせてねへめれげぜでべぺぇ])い/g, '$1え')
}

/** Возвращает канонические формы ответа: полную и без конечного «ー». */
function answerForms(value: string): { display: string; forms: string[] } {
  const kana = toAnswerKana(value)
  if (!kana) return { display: '', forms: [] }
  const forms = new Set<string>()
  forms.add(canonicalizeKana(kana))
  if (/ー+$/u.test(kana)) {
    const withoutTrailingMark = kana.replace(/ー+$/u, '')
    if (withoutTrailingMark) {
      forms.add(canonicalizeKana(withoutTrailingMark))
    }
  }
  return { display: kana, forms: [...forms] }
}

function addRawCandidate(raws: string[], value: string | undefined): void {
  const trimmed = value?.trim() ?? ''
  if (!trimmed) return
  if (!raws.includes(trimmed)) raws.push(trimmed)
}

/** Собирает допустимые ответы для карточки по шаблону. */
export function buildAnswerTargets(card: Card): AnswerTarget[] {
  const readingRaws: string[] = []

  if (card.template === 'kana') {
    addRawCandidate(readingRaws, card.reading)
  } else if (card.template === 'kanji') {
    for (const reading of card.readings) {
      addRawCandidate(readingRaws, reading.kana)
      addRawCandidate(readingRaws, reading.transcription)
    }
  } else {
    for (const reading of card.readings) {
      addRawCandidate(readingRaws, reading.kana)
      addRawCandidate(readingRaws, reading.transcription)
    }
    addRawCandidate(readingRaws, card.kanaForm)
    addRawCandidate(readingRaws, cardKanaSurface(card))
    addRawCandidate(readingRaws, card.reading)
  }

  const prompt = answerPromptSurface(card)
  if (!readingRaws.some((raw) => raw.trim() !== prompt)) return []

  const raws = [...readingRaws]
  if (card.template !== 'kana' && card.template !== 'kanji') {
    // Точное совпадение с готовой кандзи-формой не наказываем.
    addRawCandidate(raws, card.kanjiForm)
    addRawCandidate(raws, card.front)
  }

  const targets: AnswerTarget[] = []
  const seen = new Set<string>()
  for (const raw of raws) {
    const { display, forms } = answerForms(raw)
    if (!display || !forms.length) continue
    const key = forms.join('\u0000')
    if (seen.has(key)) continue
    seen.add(key)
    targets.push({ raw, display, forms })
  }
  return targets
}

export function answerPromptSurface(card: Card): string {
  return (
    cardKanjiSurface(card) ||
    cardKanaSurface(card) ||
    card.front.trim()
  )
}

export function answerMaxLength(targets: AnswerTarget[]): number {
  const longest = targets.reduce((max, target) => {
    const length = [...target.raw].length
    return length > max ? length : max
  }, 0)
  return Math.max(20, longest + 20)
}

function levenshtein(a: string, b: string): number {
  const left = [...a]
  const right = [...b]
  if (!left.length) return right.length
  if (!right.length) return left.length
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i]
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + cost,
      )
    }
    previous = current
  }
  return previous[right.length]
}

export function checkAnswer(targets: AnswerTarget[], input: string): AnswerCheckResult {
  if (!input.trim() || !targets.length) return 'wrong'
  const entered = answerForms(input)
  if (!entered.forms.length) return 'wrong'

  for (const target of targets) {
    for (const targetForm of target.forms) {
      for (const enteredForm of entered.forms) {
        if (targetForm === enteredForm) return 'correct'
      }
    }
  }

  let best = Number.POSITIVE_INFINITY
  for (const target of targets) {
    for (const targetForm of target.forms) {
      // Для одного знака любая другая кана отличается на одну правку — это не «почти верно».
      if ([...targetForm].length < 2) continue
      for (const enteredForm of entered.forms) {
        const distance = levenshtein(targetForm, enteredForm)
        if (distance < best) best = distance
      }
    }
  }
  return best === 1 ? 'almost' : 'wrong'
}

export function displayAnswerText(value: string): string {
  return toAnswerKana(value)
}

/** Приводит ответ к той же письменности, что и транскрипция на карточке. */
export function transcriptionAnswerText(value: string, transcription: string): string {
  const display = displayAnswerText(value)
  if (!display) return ''
  if (/[\u3040-\u30ff]/u.test(transcription)) return display
  if (/[\u0400-\u04ff]/u.test(transcription)) return toCyrillic(display)
  return toRomaji(display)
}

function pushSegment(
  segments: AnswerDiffSegment[],
  text: string,
  mismatch: boolean,
): void {
  if (!text) return
  const last = segments[segments.length - 1]
  if (last && last.mismatch === mismatch) last.text += text
  else segments.push({ text, mismatch })
}

/** Простая подсветка расхождения: общий префикс и суффикс остаются обычными. */
export function diffAnswerText(
  entered: string,
  expected: string,
): { entered: AnswerDiffSegment[]; expected: AnswerDiffSegment[] } {
  const left = [...entered]
  const right = [...expected]
  let prefix = 0
  while (prefix < left.length && prefix < right.length && left[prefix] === right[prefix]) {
    prefix += 1
  }
  let suffix = 0
  while (
    suffix < left.length - prefix &&
    suffix < right.length - prefix &&
    left[left.length - 1 - suffix] === right[right.length - 1 - suffix]
  ) {
    suffix += 1
  }

  const build = (chars: string[]): AnswerDiffSegment[] => {
    const segments: AnswerDiffSegment[] = []
    const end = chars.length - suffix
    pushSegment(segments, chars.slice(0, prefix).join(''), false)
    pushSegment(segments, chars.slice(prefix, end).join(''), true)
    pushSegment(segments, chars.slice(end).join(''), false)
    return segments
  }

  return { entered: build(left), expected: build(right) }
}
