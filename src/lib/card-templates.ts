import type { CardTemplate } from '../types'
import type { Translate } from './i18n'

/** Все шаблоны, включая системный. */
export const CARD_TEMPLATES: CardTemplate[] = [
  'kana',
  'kanji',
  'word',
  'verb',
  'adjective',
  'phrase',
]

type CardTemplateScript = 'kana' | 'kanji' | 'word' | 'phrase'

/** Шаблоны, для которых есть проверка слова по словарю. */
type CheckedCardTemplate = 'kanji' | 'verb' | 'adjective'

/** Как проверять слово при вводе: без проверки, по кандзи или по формам. */
type CardTemplateDetection = 'none' | 'kanji' | 'forms'

/**
 * Возможности шаблона — единый источник правды о том, какие поля и
 * действия к нему применимы. Новый шаблон должен добавляться здесь,
 * а не россыпью условий `template === ...` по компонентам.
 */
interface CardTemplateCapabilities {
  /** Шаблон доступен пользователю при создании и редактировании. */
  user: boolean
  /** Форма японской стороны. */
  script: CardTemplateScript
  /** Поле «написание каной». */
  kanaForm: boolean
  /** Поле «написание кандзи». */
  kanjiForm: boolean
  /** Список чтений кандзи на обороте. */
  readings: boolean
  /** Генерируемые формы: глагольные, прилагательные или никакие. */
  forms: 'verb' | 'adjective' | null
  /** Проверка слова по словарю при вводе. */
  detection: CardTemplateDetection
  /** Из карточки можно открывать и создавать карточки кандзи. */
  kanjiLinks: boolean
}

export const CARD_TEMPLATE_CAPABILITIES: Record<
  CardTemplate,
  CardTemplateCapabilities
> = {
  kana: {
    user: false,
    script: 'kana',
    kanaForm: false,
    kanjiForm: false,
    readings: false,
    forms: null,
    detection: 'none',
    kanjiLinks: false,
  },
  kanji: {
    user: true,
    script: 'kanji',
    kanaForm: false,
    kanjiForm: false,
    readings: true,
    forms: null,
    detection: 'kanji',
    kanjiLinks: false,
  },
  word: {
    user: true,
    script: 'word',
    kanaForm: true,
    kanjiForm: true,
    readings: false,
    forms: null,
    detection: 'none',
    kanjiLinks: true,
  },
  verb: {
    user: true,
    script: 'word',
    kanaForm: true,
    kanjiForm: true,
    readings: false,
    forms: 'verb',
    detection: 'forms',
    kanjiLinks: true,
  },
  adjective: {
    user: true,
    script: 'word',
    kanaForm: true,
    kanjiForm: true,
    readings: false,
    forms: 'adjective',
    detection: 'forms',
    kanjiLinks: true,
  },
  phrase: {
    user: true,
    script: 'phrase',
    kanaForm: false,
    kanjiForm: false,
    readings: false,
    forms: null,
    detection: 'none',
    kanjiLinks: false,
  },
}

export function cardTemplateCapabilities(
  template: CardTemplate,
): CardTemplateCapabilities {
  return CARD_TEMPLATE_CAPABILITIES[template]
}

/** Слово, глагол или прилагательное: общая кана/кандзи-сторона. */
export function isWordLikeTemplate(template: CardTemplate): boolean {
  return cardTemplateCapabilities(template).script === 'word'
}

export function isKanjiTemplate(template: CardTemplate): boolean {
  return cardTemplateCapabilities(template).script === 'kanji'
}

export function isPhraseTemplate(template: CardTemplate): boolean {
  return cardTemplateCapabilities(template).script === 'phrase'
}

export function templateUsesGeneratedForms(template: CardTemplate): boolean {
  return cardTemplateCapabilities(template).forms !== null
}

export function isCheckedCardTemplate(
  template: CardTemplate,
): template is CheckedCardTemplate {
  return cardTemplateCapabilities(template).detection !== 'none'
}

/** Шаблоны, доступные пользователю при создании и редактировании. */
export const USER_CARD_TEMPLATES: CardTemplate[] = CARD_TEMPLATES.filter(
  (template) => cardTemplateCapabilities(template).user,
)

/** Слово, глагол и прилагательное — шаблоны с каной и кандзи. */
export const WORD_LIKE_USER_TEMPLATES: CardTemplate[] = USER_CARD_TEMPLATES.filter(
  (template) => isWordLikeTemplate(template),
)

export function isCardTemplate(value: unknown): value is CardTemplate {
  return typeof value === 'string' && CARD_TEMPLATES.includes(value as CardTemplate)
}

function templateKey(
  template: CardTemplate,
  part: 'name' | 'description',
): string {
  return `cardTemplate.${template}.${part}`
}

export function cardTemplateName(t: Translate, template: CardTemplate): string {
  const key = templateKey(template, 'name')
  const value = t(key)
  return value === key ? template : value
}

export function cardTemplateDescription(
  t: Translate,
  template: CardTemplate,
): string {
  const key = templateKey(template, 'description')
  const value = t(key)
  return value === key ? '' : value
}

/** Определяет шаблон по старому типу колоды при чтении сохранённых данных. */
export function legacyDeckTemplate(
  kind: unknown,
  builtin: boolean,
): CardTemplate {
  if (kind === 'kanji') return 'kanji'
  if (kind === 'kana') return 'kana'
  if (builtin) return 'kana'
  return 'word'
}
