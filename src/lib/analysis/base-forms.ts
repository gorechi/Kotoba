import {
  VERB_FORMS,
  detectVerbClass,
  generateVerbForms,
} from '../verb-forms'
import {
  ADJECTIVE_FORMS,
  detectAdjectiveClass,
  generateAdjectiveForms,
} from '../adjective-forms'
import { deinflect } from '../deinflect'
import { analyze, type AnalyzedToken } from './analyzer'

export type MorphologyTemplate = 'verb' | 'adjective'

export interface BaseFormCandidate {
  base: string
  reading: string
  pos: string
}

const BASE_FORM = '基本形'
const VERB = '動詞'
const ADJECTIVE = '形容詞'
const NA_ADJECTIVE_DETAIL = '形容動詞語幹'
const SELF_STANDING = '自立'
const NON_SELF_STANDING = '非自立'

function isVerbToken(token: AnalyzedToken): boolean {
  return token.known && token.pos === VERB && token.posDetail1 === SELF_STANDING
}

function isAdjectiveToken(token: AnalyzedToken): boolean {
  return (
    token.known &&
    ((token.pos === ADJECTIVE && token.posDetail1 === SELF_STANDING) ||
      (token.pos === '名詞' && token.posDetail1 === NA_ADJECTIVE_DETAIL))
  )
}

function isBaseToken(
  token: AnalyzedToken,
  template: MorphologyTemplate,
): boolean {
  if (template === 'verb') {
    return (
      isVerbToken(token) &&
      token.base === token.surface &&
      token.conjugatedForm === BASE_FORM
    )
  }
  return (
    isAdjectiveToken(token) &&
    token.base === token.surface &&
    (token.pos === '名詞' || token.conjugatedForm === BASE_FORM)
  )
}

/**
 * Словарная форма составного глагола из двух частей:
 * 食べ + 始める, 食べ + すぎる. Короткие «хвосты» вроде 読み + る
 * сюда не попадают: у суффикса должно быть хотя бы два знака.
 */
function isCompoundVerbBase(tokens: AnalyzedToken[]): boolean {
  if (tokens.length !== 2) return false
  const [first, second] = tokens
  return (
    isVerbToken(first) &&
    first.conjugatedForm === '連用形' &&
    second.known &&
    second.pos === VERB &&
    second.posDetail1 === NON_SELF_STANDING &&
    second.conjugatedForm === BASE_FORM &&
    second.surface.length >= 2
  )
}

/** Существительное перед する: 勉強 + する, 説明 + する. */
function suruCompound(
  tokens: AnalyzedToken[],
  template: MorphologyTemplate,
): { noun: AnalyzedToken; verb: AnalyzedToken; index: number } | null {
  if (template !== 'verb') return null
  const index = tokens.findIndex(isVerbToken)
  if (index <= 0) return null
  const verb = tokens[index]
  const noun = tokens[index - 1]
  if (
    verb.base !== 'する' ||
    noun.pos !== '名詞' ||
    noun.end !== verb.start ||
    noun.posDetail1 === NON_SELF_STANDING
  ) {
    return null
  }
  return { noun, verb, index }
}

function isSuruCompoundBase(
  tokens: AnalyzedToken[],
  template: MorphologyTemplate,
): boolean {
  const parts = suruCompound(tokens, template)
  return Boolean(
    parts &&
      parts.index === tokens.length - 1 &&
      parts.verb.surface === 'する' &&
      parts.verb.conjugatedForm === BASE_FORM,
  )
}

/** 持ってくる, 食べていく — составное сказуемое, а не форма одного глагола. */
function isTeCompoundExpression(
  tokens: AnalyzedToken[],
  index: number,
): boolean {
  for (let i = index + 1; i < tokens.length - 1; i += 1) {
    if (tokens[i].pos !== '助詞') continue
    const next = tokens[i + 1]
    if (
      (tokens[i].surface === 'て' || tokens[i].surface === 'で') &&
      next.known &&
      next.pos === VERB &&
      next.posDetail1 === NON_SELF_STANDING &&
      (next.base === 'くる' || next.base === 'いく')
    ) {
      return true
    }
  }
  return false
}

function isBaseInput(
  tokens: AnalyzedToken[],
  template: MorphologyTemplate,
): boolean {
  if (tokens.length === 1 && isBaseToken(tokens[0], template)) return true
  if (template !== 'verb') return false
  return isCompoundVerbBase(tokens) || isSuruCompoundBase(tokens, template)
}

function contentIndex(
  tokens: AnalyzedToken[],
  template: MorphologyTemplate,
): number {
  return tokens.findIndex((token) =>
    template === 'verb' ? isVerbToken(token) : isAdjectiveToken(token),
  )
}

async function baseCandidate(
  candidate: string,
  template: MorphologyTemplate,
  expectedType?: string,
): Promise<BaseFormCandidate | null> {
  if (!candidate || candidate.length > 80) return null
  const tokens = await analyze(candidate)
  if (!tokens.length) return null

  if (template === 'verb') {
    if (tokens.length === 1 && isBaseToken(tokens[0], template)) {
      if (expectedType && tokens[0].conjugatedType !== expectedType) return null
      return {
        base: candidate,
        reading: tokens[0].reading,
        pos: VERB,
      }
    }
    if (
      isCompoundVerbBase(tokens) ||
      isSuruCompoundBase(tokens, template)
    ) {
      return {
        base: candidate,
        reading: tokens.map((token) => token.reading).join(''),
        pos: VERB,
      }
    }
    return null
  }

  if (tokens.length === 1 && isBaseToken(tokens[0], template)) {
    return {
      base: candidate,
      reading: tokens[0].reading,
      pos: tokens[0].pos,
    }
  }
  return null
}

/** Проверяет, что ввод действительно раскладывается в эту словарную форму. */
function isKnownForm(
  base: string,
  original: string,
  template: MorphologyTemplate,
  reversed: string[],
): boolean {
  if (reversed.includes(base)) return true
  if (template === 'verb') {
    const forms = generateVerbForms(base, detectVerbClass(base))
    return VERB_FORMS.some((form) => forms[form.key].trim() === original)
  }
  const forms = generateAdjectiveForms(base, detectAdjectiveClass(base))
  return ADJECTIVE_FORMS.some((form) => forms[form.key].trim() === original)
}

/**
 * Ищет словарные формы для введённого слова.
 * Пустой массив означает «слово уже выглядит как базовая форма или не разобралось».
 */
export async function findBaseFormCandidates(
  surface: string,
  template: MorphologyTemplate,
): Promise<BaseFormCandidate[]> {
  const value = surface.trim()
  if (!value) return []

  const tokens = await analyze(value)
  if (!tokens.length || isBaseInput(tokens, template)) return []

  const index = contentIndex(tokens, template)
  if (index < 0) return []

  const content = tokens[index]
  const compound = suruCompound(tokens, template)
  const isSuru = compound?.index === index
  // Фраза вроде «コーヒーを飲みます» — не форма одного слова.
  if (index > 0 && !isSuru) return []
  if (isTeCompoundExpression(tokens, index)) return []

  const reversed = deinflect(value).slice(0, 20)
  const result: BaseFormCandidate[] = []
  const seen = new Set<string>([value])

  const add = (candidate: BaseFormCandidate | null) => {
    if (!candidate || seen.has(candidate.base)) return
    seen.add(candidate.base)
    result.push(candidate)
  }

  if (isSuru && compound) {
    add(
      await baseCandidate(
        `${compound.noun.surface}${compound.verb.base}`,
        template,
      ),
    )
  } else if (
    content.base !== value &&
    isKnownForm(content.base, value, template, reversed)
  ) {
    add(await baseCandidate(content.base, template))
  }

  const expectedType = template === 'verb' ? content.conjugatedType : ''
  for (const candidate of reversed) {
    if (candidate === value || seen.has(candidate)) continue
    if (isSuru && candidate === content.base) continue
    add(await baseCandidate(candidate, template, expectedType))
  }

  // У составного глагола полная словарная форма важнее короткой основы.
  if (template === 'verb' && result.length > 1) {
    result.sort((a, b) => b.base.length - a.base.length)
  }

  return result
}

/** Ключ формы, в которую раскладывается исходное слово. */
export function matchingVerbForm(
  base: string,
  reading: string,
  original: string,
): string | null {
  const generated = generateVerbForms(base, detectVerbClass(base, reading), reading)
  return (
    VERB_FORMS.find((form) => generated[form.key].trim() === original.trim())?.key ??
    null
  )
}

/** Ключ формы прилагательного, в которую раскладывается исходное слово. */
export function matchingAdjectiveForm(base: string, original: string): string | null {
  const generated = generateAdjectiveForms(base, detectAdjectiveClass(base))
  return (
    ADJECTIVE_FORMS.find((form) => generated[form.key].trim() === original.trim())?.key ??
    null
  )
}
