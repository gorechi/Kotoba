import type { AdjectiveClass, AdjectiveFormKey } from '../types'

export interface AdjectiveFormDef {
  key: AdjectiveFormKey
  labelKey: string
}

/** Все поддерживаемые типы прилагательных. */
export const ADJECTIVE_CLASSES: AdjectiveClass[] = ['i', 'na']

export const ADJECTIVE_CLASS_LABEL_KEYS: Record<AdjectiveClass, string> = {
  i: 'adjectiveForm.classI',
  na: 'adjectiveForm.classNa',
}

/** Короткий набор для оборота карточки в изучении. */
export const COMPACT_ADJECTIVE_FORM_KEYS: Record<
  AdjectiveClass,
  AdjectiveFormKey[]
> = {
  i: [
    'negative',
    'past',
    'pastNegative',
    'te',
    'adverb',
    'conditional',
    'polite',
    'presumptive',
  ],
  na: [
    'attributive',
    'negative',
    'past',
    'pastNegative',
    'te',
    'adverb',
    'conditional',
    'polite',
  ],
}

/** Курируемый набор основных форм. */
export const ADJECTIVE_FORMS: AdjectiveFormDef[] = [
  { key: 'dictionary', labelKey: 'adjectiveForm.dictionary' },
  { key: 'attributive', labelKey: 'adjectiveForm.attributive' },
  { key: 'negative', labelKey: 'adjectiveForm.negative' },
  { key: 'past', labelKey: 'adjectiveForm.past' },
  { key: 'pastNegative', labelKey: 'adjectiveForm.pastNegative' },
  { key: 'te', labelKey: 'adjectiveForm.te' },
  { key: 'adverb', labelKey: 'adjectiveForm.adverb' },
  { key: 'conditional', labelKey: 'adjectiveForm.conditional' },
  { key: 'polite', labelKey: 'adjectiveForm.polite' },
  { key: 'politeNegative', labelKey: 'adjectiveForm.politeNegative' },
  { key: 'politePast', labelKey: 'adjectiveForm.politePast' },
  { key: 'politePastNegative', labelKey: 'adjectiveForm.politePastNegative' },
  { key: 'presumptive', labelKey: 'adjectiveForm.presumptive' },
  { key: 'nominal', labelKey: 'adjectiveForm.nominal' },
  { key: 'sou', labelKey: 'adjectiveForm.sou' },
  { key: 'sugiru', labelKey: 'adjectiveForm.sugiru' },
  { key: 'naru', labelKey: 'adjectiveForm.naru' },
  { key: 'suru', labelKey: 'adjectiveForm.suru' },
]

/**
 * На-прилагательные, которые заканчиваются на «い» и иначе попали бы
 * в и-прилагательные.
 */
const NA_I_EXCEPTIONS = new Set([
  'きれい',
  'キレイ',
  'きらい',
  'キライ',
  'とくい',
  'トクイ',
  'ゆうめい',
  'ユウメイ',
  'いがい',
  'イガイ',
  'さいわい',
  'サイワイ',
  'ゆかい',
  'ユカイ',
  'あんい',
  'アンイ',
  'ふへい',
  'フヘイ',
])

/** Особые основы: いい и его производные спрягаются через «よ». */
function isYoiStem(front: string): boolean {
  return (
    (front.endsWith('いい') || front.endsWith('よい')) &&
    !front.endsWith('かわいい')
  )
}

/** Определяет тип прилагательного по словарной форме. */
export function detectAdjectiveClass(front: string): AdjectiveClass {
  const value = front.trim()
  if (!value) return 'i'
  if (NA_I_EXCEPTIONS.has(value)) return 'na'
  return value.endsWith('い') ? 'i' : 'na'
}

function emptyForms(): Record<AdjectiveFormKey, string> {
  return {
    dictionary: '',
    attributive: '',
    negative: '',
    past: '',
    pastNegative: '',
    te: '',
    adverb: '',
    conditional: '',
    polite: '',
    politeNegative: '',
    politePast: '',
    politePastNegative: '',
    presumptive: '',
    nominal: '',
    sou: '',
    sugiru: '',
    naru: '',
    suru: '',
  }
}

/** Основа и-прилагательного (с учётом いい). */
function iStem(front: string): string {
  if (isYoiStem(front)) return `${front.slice(0, -2)}よ`
  return front.slice(0, -1)
}

function iForms(front: string): Record<AdjectiveFormKey, string> {
  const forms = emptyForms()
  const stem = iStem(front)
  const yoi = isYoiStem(front)
  forms.dictionary = front
  forms.attributive = front
  forms.negative = `${stem}くない`
  forms.past = `${stem}かった`
  forms.pastNegative = `${stem}くなかった`
  forms.te = `${stem}くて`
  forms.adverb = `${stem}く`
  forms.conditional = `${stem}ければ`
  forms.polite = `${front}です`
  forms.politeNegative = `${stem}くないです`
  forms.politePast = `${stem}かったです`
  forms.politePastNegative = `${stem}くなかったです`
  forms.presumptive = `${front}だろう`
  forms.nominal = `${stem}さ`
  forms.sou = yoi ? `${stem}さそう` : `${stem}そう`
  forms.sugiru = `${stem}すぎる`
  forms.naru = `${stem}くなる`
  forms.suru = `${stem}くする`
  return forms
}

function naForms(front: string): Record<AdjectiveFormKey, string> {
  const forms = emptyForms()
  forms.dictionary = front
  forms.attributive = `${front}な`
  forms.negative = `${front}じゃない`
  forms.past = `${front}だった`
  forms.pastNegative = `${front}じゃなかった`
  forms.te = `${front}で`
  forms.adverb = `${front}に`
  forms.conditional = `${front}なら`
  forms.polite = `${front}です`
  forms.politeNegative = `${front}じゃないです`
  forms.politePast = `${front}でした`
  forms.politePastNegative = `${front}じゃなかったです`
  forms.presumptive = `${front}だろう`
  forms.nominal = `${front}さ`
  forms.sou = `${front}そう`
  forms.sugiru = `${front}すぎる`
  forms.naru = `${front}になる`
  forms.suru = `${front}にする`
  return forms
}

/** Генерирует основные формы от словарной формы. */
export function generateAdjectiveForms(
  front: string,
  adjectiveClass?: AdjectiveClass,
): Record<AdjectiveFormKey, string> {
  const value = front.trim()
  if (!value) return emptyForms()
  const resolved = adjectiveClass ?? detectAdjectiveClass(value)
  return resolved === 'na' ? naForms(value) : iForms(value)
}

/** Формы, которые имеют смысл для выбранного типа. */
export function adjectiveFormDefs(
  adjectiveClass: AdjectiveClass,
): AdjectiveFormDef[] {
  return ADJECTIVE_FORMS.filter(
    (form) =>
      form.key !== 'dictionary' &&
      (form.key !== 'attributive' || adjectiveClass === 'na'),
  )
}

/** Накладывает ручные правки на сгенерированные формы. */
export function resolveAdjectiveForms(
  front: string,
  adjectiveClass?: AdjectiveClass,
  overrides?: Partial<Record<AdjectiveFormKey, string>>,
): Array<{ key: AdjectiveFormKey; labelKey: string; value: string }> {
  const generated = generateAdjectiveForms(front, adjectiveClass)
  return ADJECTIVE_FORMS.map((form) => ({
    ...form,
    value: overrides?.[form.key]?.trim() || generated[form.key],
  }))
}

/** Оставляет только формы, которые отличаются от сгенерированных. */
export function adjectiveFormOverrides(
  generated: Record<AdjectiveFormKey, string>,
  values: Record<AdjectiveFormKey, string>,
): Partial<Record<AdjectiveFormKey, string>> {
  const overrides: Partial<Record<AdjectiveFormKey, string>> = {}
  for (const { key } of ADJECTIVE_FORMS) {
    const value = values[key]?.trim() ?? ''
    if (value && value !== generated[key]) overrides[key] = value
  }
  return overrides
}
