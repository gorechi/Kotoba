import type { AppData, TextDocument, TextMark, TextTranslation } from '../types'
import { buildTextMarks, cardsForTextSearch } from './text-marks'
import { uid } from './utils'

/** Создаёт запись загруженного текста. */
export function createTextDocument(
  title: string,
  body: string,
  now = Date.now(),
  marks: TextMark[] = [],
  translations: TextTranslation[] = [],
): TextDocument {
  return {
    id: uid('text'),
    title: title.trim(),
    body: body.trim(),
    marks,
    translations,
    createdAt: now,
  }
}

/** Добавляет текст в начало библиотеки и сразу связывает его с карточками. */
export function addText(
  current: AppData,
  title: string,
  body: string,
  now = Date.now(),
): AppData {
  const cleanBody = body.trim()
  const marks = buildTextMarks(
    cleanBody,
    cardsForTextSearch(current.cards, current.decks),
  )
  return {
    ...current,
    texts: [createTextDocument(title, cleanBody, now, marks), ...current.texts],
  }
}

/** Сохраняет перевод предложения или удаляет его, если текст пустой. */
export function setSentenceTranslation(
  current: AppData,
  textId: string,
  start: number,
  end: number,
  translation: string,
): AppData {
  const clean = translation.trim()
  return {
    ...current,
    texts: current.texts.map((item) => {
      if (item.id !== textId) return item
      const others = item.translations.filter(
        (entry) => entry.start !== start || entry.end !== end,
      )
      const translations = clean
        ? [...others, { start, end, text: clean }].sort((a, b) => a.start - b.start)
        : others
      return { ...item, translations }
    }),
  }
}
