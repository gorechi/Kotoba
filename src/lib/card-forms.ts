import type { Card } from '../types'
import { detectKanaScript } from './kana-script'

/** Значения полей «слово/знак» и «написание кандзи» в форме. */
export interface CardFormValues {
  main: string
  kanji: string
}

/** Основное поле карточки: кана, если она есть. */
export function cardMainValue(card: Pick<Card, 'front' | 'kanaForm' | 'kanjiForm'>): string {
  if (card.kanaForm?.trim()) return card.kanaForm.trim()
  if (card.kanjiForm?.trim()) return ''
  return card.front
}

/** Написание кандзи, если оно задано отдельно. */
export function cardKanjiValue(card: Pick<Card, 'kanjiForm'>): string {
  return card.kanjiForm?.trim() || ''
}

/** Значения для формы существующей карточки. */
export function formValuesForCard(card: Card): CardFormValues {
  return {
    main: cardMainValue(card),
    kanji: cardKanjiValue(card),
  }
}

/** Разбирает введённое написание на основное поле и кандзи. */
export function formValuesFromFront(front: string): CardFormValues {
  const value = front.trim()
  if (!value) return { main: '', kanji: '' }
  return isKanaOnly(value)
    ? { main: value, kanji: '' }
    : { main: '', kanji: value }
}

/** Главная форма слова для проверок, форм и связей. */
export function primaryWord(main: string, kanji: string): string {
  return kanji.trim() || main.trim()
}

/** Только кана: иероглифов и других знаков нет. */
export function isKanaOnly(text: string): boolean {
  const value = text.trim()
  return Boolean(value) && Boolean(detectKanaScript(value))
}

export interface SavedForms {
  front: string
  kanaForm?: string
  kanjiForm?: string
}

/** Приводит поля формы к тому, что сохраняется в карточке. */
export function formsForSave(main: string, kanji: string): SavedForms {
  const mainValue = main.trim()
  const kanjiValue = kanji.trim()
  const kanaForm = isKanaOnly(mainValue) ? mainValue : undefined
  const kanjiForm =
    kanjiValue ||
    (mainValue && !isKanaOnly(mainValue) ? mainValue : undefined)
  return {
    front: kanjiForm || kanaForm || '',
    kanaForm,
    kanjiForm,
  }
}
