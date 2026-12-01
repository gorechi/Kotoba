import type { CardTemplate } from '../types'
import type { Translate } from './i18n'

/** Все доступные шаблоны карточек. */
export const CARD_TEMPLATES: CardTemplate[] = [
  'kana',
  'kanji',
  'word',
  'verb',
  'adjective',
]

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
