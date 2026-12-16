import type { Card, StudyScript } from '../types'
import { detectKanaScript } from './kana-script'

interface CardSurfaces {
  primary: string
  secondary?: string
}

/** Кана-форма карточки: явная или main, если он записан каной. */
export function cardKanaSurface(card: Card): string {
  const explicit = card.kanaForm?.trim()
  if (explicit) return explicit
  return detectKanaScript(card.front) ? card.front.trim() : ''
}

/** Кандзи-форма карточки: явная или front, если он не чистая кана. */
export function cardKanjiSurface(card: Card): string {
  const explicit = card.kanjiForm?.trim()
  if (explicit) return explicit
  return card.front.trim() && !detectKanaScript(card.front)
    ? card.front.trim()
    : ''
}

/**
 * Что показывать на карточке в выбранном режиме.
 * Системная кана и кандзи-карточки всегда показывают свой front.
 */
export function cardSurfaces(
  card: Card,
  script: StudyScript = 'kanji',
): CardSurfaces {
  if (
    card.template === 'kana' ||
    card.template === 'kanji' ||
    card.template === 'phrase'
  ) {
    return { primary: card.front }
  }

  const kana = cardKanaSurface(card)
  const kanji = cardKanjiSurface(card)

  if (script === 'kana') {
    return { primary: kana || card.front }
  }
  if (script === 'kanji') {
    return { primary: kanji || card.front }
  }

  const primary = kanji || kana || card.front
  const secondary = kana && kana !== primary ? kana : undefined
  return { primary, secondary }
}

/** Основа для генерации форм в выбранной письменности. */
export function cardFormBase(
  card: Card,
  script: StudyScript = 'kanji',
): string {
  if (
    card.template === 'kana' ||
    card.template === 'kanji' ||
    card.template === 'phrase'
  ) {
    return card.front
  }
  if (script === 'kana') {
    return cardKanaSurface(card) || card.front
  }
  return cardKanjiSurface(card) || cardKanaSurface(card) || card.front
}
