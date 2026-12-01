import type { VerbClass, VerbFormKey } from '../types'

export interface VerbFormDef {
  key: VerbFormKey
  labelKey: string
}

/** Все поддерживаемые классы глаголов. */
export const VERB_CLASSES: VerbClass[] = ['godan', 'ichidan', 'suru', 'kuru']

export const VERB_CLASS_LABEL_KEYS: Record<VerbClass, string> = {
  godan: 'verbForm.classGodan',
  ichidan: 'verbForm.classIchidan',
  suru: 'verbForm.classSuru',
  kuru: 'verbForm.classKuru',
}

/** Короткий набор для оборота карточки в изучении. */
export const COMPACT_VERB_FORM_KEYS: VerbFormKey[] = [
  'masu',
  'te',
  'ta',
  'nai',
  'potential',
  'volitional',
  'conditional',
  'imperative',
]

/** Курируемый набор основных форм. */
export const VERB_FORMS: VerbFormDef[] = [
  { key: 'dictionary', labelKey: 'verbForm.dictionary' },
  { key: 'masu', labelKey: 'verbForm.masu' },
  { key: 'masen', labelKey: 'verbForm.masen' },
  { key: 'mashita', labelKey: 'verbForm.mashita' },
  { key: 'masenDeshita', labelKey: 'verbForm.masenDeshita' },
  { key: 'te', labelKey: 'verbForm.te' },
  { key: 'ta', labelKey: 'verbForm.ta' },
  { key: 'nai', labelKey: 'verbForm.nai' },
  { key: 'nakatta', labelKey: 'verbForm.nakatta' },
  { key: 'potential', labelKey: 'verbForm.potential' },
  { key: 'passive', labelKey: 'verbForm.passive' },
  { key: 'causative', labelKey: 'verbForm.causative' },
  { key: 'causativePassive', labelKey: 'verbForm.causativePassive' },
  { key: 'volitional', labelKey: 'verbForm.volitional' },
  { key: 'conditional', labelKey: 'verbForm.conditional' },
  { key: 'imperative', labelKey: 'verbForm.imperative' },
  { key: 'tai', labelKey: 'verbForm.tai' },
  { key: 'progressive', labelKey: 'verbForm.progressive' },
]

const I_RU_E_RU =
  'いきしちにひみりぎじびぴえけせてねへめれげぜでべぺ'

/**
 * Распространённые годан-глаголы на -る, которые иначе попали бы
 * в ичидан по окончанию -iru / -eru.
 */
const GODAN_RU_EXCEPTIONS = new Set([
  '帰る',
  '返る',
  '入る',
  '走る',
  '知る',
  '切る',
  '要る',
  '限る',
  '滑る',
  '蹴る',
  '混じる',
  '交じる',
  '茂る',
  '湿る',
  '照る',
  '握る',
  '練る',
  '捻る',
  '参る',
  '散る',
  '喋る',
  '減る',
  '焦る',
  '遮る',
  '罵る',
  '陥る',
  '覆る',
  '蘇る',
  '甦る',
  '弄る',
  '契る',
  '翻る',
  '煎る',
  '炒る',
  '鋳る',
])

/** Ичидан-глаголы, которые по написанию похожи на другие классы. */
const ICHIDAN_EXCEPTIONS = new Set(['出来る'])

/** Годан-глаголы на -う с исключением в те-форме. */
const GODAN_U_EXCEPTIONS = new Set(['問う', '請う', '乞う', '恋う'])

/** Однозначные годан-глаголы, записанные только каной. */
const GODAN_KANA_EXCEPTIONS = new Set([
  'はいる',
  'はしる',
  'しる',
  'かぎる',
  'すべる',
  'まじる',
  'しゃべる',
  'ののしる',
  'おちいる',
  'くつがえる',
  'よみがえる',
  'いじる',
  'ちぎる',
  'ひるがえる',
  'さえぎる',
  'にぎる',
  'まいる',
  'ちる',
  'しげる',
  'てる',
  'あせる',
  'ける',
])

const GODAN_ROWS: Record<string, { a: string; i: string; e: string; o: string }> = {
  う: { a: 'わ', i: 'い', e: 'え', o: 'お' },
  く: { a: 'か', i: 'き', e: 'け', o: 'こ' },
  ぐ: { a: 'が', i: 'ぎ', e: 'げ', o: 'ご' },
  す: { a: 'さ', i: 'し', e: 'せ', o: 'そ' },
  つ: { a: 'た', i: 'ち', e: 'て', o: 'と' },
  ぬ: { a: 'な', i: 'に', e: 'ね', o: 'の' },
  ぶ: { a: 'ば', i: 'び', e: 'べ', o: 'ぼ' },
  む: { a: 'ま', i: 'み', e: 'め', o: 'も' },
  る: { a: 'ら', i: 'り', e: 'れ', o: 'ろ' },
}

const HONORIFIC_MASU: Array<{ ending: string; stem: string; imperative: string }> = [
  { ending: 'くださる', stem: 'くださいます', imperative: 'ください' },
  { ending: 'おっしゃる', stem: 'おっしゃいます', imperative: 'おっしゃい' },
  { ending: 'いらっしゃる', stem: 'いらっしゃいます', imperative: 'いらっしゃい' },
  { ending: 'なさる', stem: 'なさいます', imperative: 'なさい' },
  { ending: 'ござる', stem: 'ございます', imperative: 'ござい' },
]

/** Определяет класс глагола по словарной форме и чтению. */
export function detectVerbClass(front: string, reading = ''): VerbClass {
  const value = front.trim()
  if (!value) return 'godan'
  if (ICHIDAN_EXCEPTIONS.has(value)) return 'ichidan'
  if (value.endsWith('する')) return 'suru'
  if (value.endsWith('来る')) return 'kuru'
  if (
    value === 'くる' ||
    value.endsWith('てくる') ||
    value.endsWith('でくる')
  ) {
    return 'kuru'
  }
  if (!value.endsWith('る')) return 'godan'
  if (GODAN_RU_EXCEPTIONS.has(value) || GODAN_KANA_EXCEPTIONS.has(value)) {
    return 'godan'
  }
  const previous = value[value.length - 2]
  if (previous && I_RU_E_RU.includes(previous)) return 'ichidan'

  const cleanReading = reading.trim().toLowerCase()
  const kanaPrevious = cleanReading[cleanReading.length - 2]
  if (
    cleanReading.endsWith('る') &&
    kanaPrevious &&
    I_RU_E_RU.includes(kanaPrevious)
  ) {
    return 'ichidan'
  }
  const romaji = cleanReading.match(/([aeiou])ru$/)
  if (romaji) return romaji[1] === 'i' || romaji[1] === 'e' ? 'ichidan' : 'godan'
  const cyrillic = cleanReading.match(/([аеёиоуыэюя])ру$/)
  if (cyrillic) {
    return ['е', 'ё', 'и', 'э'].includes(cyrillic[1]) ? 'ichidan' : 'godan'
  }

  return 'godan'
}

function emptyForms(): Record<VerbFormKey, string> {
  return {
    dictionary: '',
    masu: '',
    masen: '',
    mashita: '',
    masenDeshita: '',
    te: '',
    ta: '',
    nai: '',
    nakatta: '',
    potential: '',
    passive: '',
    causative: '',
    causativePassive: '',
    volitional: '',
    conditional: '',
    imperative: '',
    tai: '',
    progressive: '',
  }
}

function godanTeTa(stem: string, ending: string, te: boolean): string {
  if (ending === 'う' || ending === 'つ' || ending === 'る') {
    return `${stem}${te ? 'って' : 'った'}`
  }
  if (ending === 'む' || ending === 'ぶ' || ending === 'ぬ') {
    return `${stem}${te ? 'んで' : 'んだ'}`
  }
  if (ending === 'く') return `${stem}${te ? 'いて' : 'いた'}`
  if (ending === 'ぐ') return `${stem}${te ? 'いで' : 'いだ'}`
  if (ending === 'す') return `${stem}${te ? 'して' : 'した'}`
  return `${stem}${te ? 'て' : 'た'}`
}

function godanForms(front: string): Record<VerbFormKey, string> {
  const forms = emptyForms()
  forms.dictionary = front
  const ending = front[front.length - 1]
  const row = GODAN_ROWS[ending]
  if (!row) return forms
  const stem = front.slice(0, -1)
  const isIku =
    front === '行く' ||
    front === 'いく' ||
    front.endsWith('行く') ||
    front.endsWith('いく')
  const isUException = GODAN_U_EXCEPTIONS.has(front)
  const te = isIku
    ? `${stem}って`
    : isUException
      ? `${stem}うて`
      : godanTeTa(stem, ending, true)
  const ta = isIku
    ? `${stem}った`
    : isUException
      ? `${stem}うた`
      : godanTeTa(stem, ending, false)

  forms.masu = `${stem}${row.i}ます`
  forms.masen = `${stem}${row.i}ません`
  forms.mashita = `${stem}${row.i}ました`
  forms.masenDeshita = `${stem}${row.i}ませんでした`
  forms.te = te
  forms.ta = ta
  forms.nai = `${stem}${row.a}ない`
  forms.nakatta = `${stem}${row.a}なかった`
  forms.potential = `${stem}${row.e}る`
  forms.passive = `${stem}${row.a}れる`
  forms.causative = `${stem}${row.a}せる`
  forms.causativePassive = `${stem}${row.a}せられる`
  forms.volitional = `${stem}${row.o}う`
  forms.conditional = `${stem}${row.e}ば`
  forms.imperative = `${stem}${row.e}`
  forms.tai = `${stem}${row.i}たい`
  forms.progressive = `${te}いる`

  if (front === 'ある') forms.potential = 'ありえる'

  if (front === 'ある' || front.endsWith('ある')) {
    const prefix = front.slice(0, -2)
    forms.nai = `${prefix}ない`
    forms.nakatta = `${prefix}なかった`
  }

  for (const special of HONORIFIC_MASU) {
    if (!front.endsWith(special.ending)) continue
    const prefix = front.slice(0, -special.ending.length)
    forms.masu = `${prefix}${special.stem}`
    forms.masen = `${prefix}${special.stem.replace('います', 'いません')}`
    forms.mashita = `${prefix}${special.stem.replace('います', 'いました')}`
    forms.masenDeshita = `${prefix}${special.stem.replace('います', 'いませんでした')}`
    forms.imperative = `${prefix}${special.imperative}`
    forms.tai = `${prefix}${special.stem}たい`
    break
  }

  if (front === 'くれる' || front.endsWith('くれる')) {
    forms.imperative = `${front.slice(0, -3)}くれ`
  }

  return forms
}

function ichidanForms(front: string): Record<VerbFormKey, string> {
  const forms = emptyForms()
  forms.dictionary = front
  const stem = front.slice(0, -1)
  forms.masu = `${stem}ます`
  forms.masen = `${stem}ません`
  forms.mashita = `${stem}ました`
  forms.masenDeshita = `${stem}ませんでした`
  forms.te = `${stem}て`
  forms.ta = `${stem}た`
  forms.nai = `${stem}ない`
  forms.nakatta = `${stem}なかった`
  forms.potential = `${stem}られる`
  forms.passive = `${stem}られる`
  forms.causative = `${stem}させる`
  forms.causativePassive = `${stem}させられる`
  forms.volitional = `${stem}よう`
  forms.conditional = `${stem}れば`
  forms.imperative = `${stem}ろ`
  forms.tai = `${stem}たい`
  forms.progressive = `${stem}ている`
  if (front === 'くれる' || front.endsWith('くれる')) {
    forms.imperative = `${front.slice(0, -3)}くれ`
  }
  return forms
}

function suruForms(front: string): Record<VerbFormKey, string> {
  const forms = emptyForms()
  forms.dictionary = front
  const prefix = front.slice(0, -2)
  forms.masu = `${prefix}します`
  forms.masen = `${prefix}しません`
  forms.mashita = `${prefix}しました`
  forms.masenDeshita = `${prefix}しませんでした`
  forms.te = `${prefix}して`
  forms.ta = `${prefix}した`
  forms.nai = `${prefix}しない`
  forms.nakatta = `${prefix}しなかった`
  forms.potential = `${prefix}できる`
  forms.passive = `${prefix}される`
  forms.causative = `${prefix}させる`
  forms.causativePassive = `${prefix}させられる`
  forms.volitional = `${prefix}しよう`
  forms.conditional = `${prefix}すれば`
  forms.imperative = `${prefix}しろ`
  forms.tai = `${prefix}したい`
  forms.progressive = `${prefix}している`
  return forms
}

function kuruForms(front: string): Record<VerbFormKey, string> {
  const forms = emptyForms()
  forms.dictionary = front
  const kana = front.endsWith('くる')
  if (kana) {
    const prefix = front.slice(0, -2)
    forms.masu = `${prefix}きます`
    forms.masen = `${prefix}きません`
    forms.mashita = `${prefix}きました`
    forms.masenDeshita = `${prefix}きませんでした`
    forms.te = `${prefix}きて`
    forms.ta = `${prefix}きた`
    forms.nai = `${prefix}こない`
    forms.nakatta = `${prefix}こなかった`
    forms.potential = `${prefix}こられる`
    forms.passive = `${prefix}こられる`
    forms.causative = `${prefix}こさせる`
    forms.causativePassive = `${prefix}こさせられる`
    forms.volitional = `${prefix}こよう`
    forms.conditional = `${prefix}くれば`
    forms.imperative = `${prefix}こい`
    forms.tai = `${prefix}きたい`
    forms.progressive = `${prefix}きている`
    return forms
  }

  const prefix = front.slice(0, -2)
  forms.masu = `${prefix}来ます`
  forms.masen = `${prefix}来ません`
  forms.mashita = `${prefix}来ました`
  forms.masenDeshita = `${prefix}来ませんでした`
  forms.te = `${prefix}来て`
  forms.ta = `${prefix}来た`
  forms.nai = `${prefix}来ない`
  forms.nakatta = `${prefix}来なかった`
  forms.potential = `${prefix}来られる`
  forms.passive = `${prefix}来られる`
  forms.causative = `${prefix}来させる`
  forms.causativePassive = `${prefix}来させられる`
  forms.volitional = `${prefix}来よう`
  forms.conditional = `${prefix}来れば`
  forms.imperative = `${prefix}来い`
  forms.tai = `${prefix}来たい`
  forms.progressive = `${prefix}来ている`
  return forms
}

/** Генерирует основные формы от словарной формы. */
export function generateVerbForms(
  front: string,
  verbClass?: VerbClass,
  reading = '',
): Record<VerbFormKey, string> {
  const value = front.trim()
  if (!value) return emptyForms()
  const resolved = verbClass ?? detectVerbClass(value, reading)
  if (resolved === 'suru') return suruForms(value)
  if (resolved === 'kuru') return kuruForms(value)
  if (resolved === 'ichidan') return ichidanForms(value)
  return godanForms(value)
}

/** Накладывает ручные правки на сгенерированные формы. */
export function resolveVerbForms(
  front: string,
  verbClass?: VerbClass,
  overrides?: Partial<Record<VerbFormKey, string>>,
  reading = '',
): Array<{ key: VerbFormKey; labelKey: string; value: string }> {
  const generated = generateVerbForms(front, verbClass, reading)
  return VERB_FORMS.map((form) => ({
    ...form,
    value: overrides?.[form.key]?.trim() || generated[form.key],
  }))
}

/** Оставляет только формы, которые отличаются от сгенерированных. */
export function verbFormOverrides(
  generated: Record<VerbFormKey, string>,
  values: Record<VerbFormKey, string>,
): Partial<Record<VerbFormKey, string>> {
  const overrides: Partial<Record<VerbFormKey, string>> = {}
  for (const { key } of VERB_FORMS) {
    const value = values[key]?.trim() ?? ''
    if (value && value !== generated[key]) overrides[key] = value
  }
  return overrides
}
