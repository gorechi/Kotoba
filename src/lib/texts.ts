import type {
  AppData,
  TextDocument,
  TextMark,
  TextStory,
  TextTranslation,
} from '../types'
import { splitSentences } from './sentences'
import { buildTextMarks, cardsForTextSearch } from './text-marks'
import { uid } from './utils'

export interface TextMeta {
  source?: string
  storyId?: string
  /** Создать историю с таким названием или использовать существующую. */
  newStoryTitle?: string
}

export interface TextChanges extends TextMeta {
  title: string
  body: string
}

/** Создаёт запись загруженного текста. */
export function createTextDocument(
  title: string,
  body: string,
  now = Date.now(),
  marks: TextMark[] = [],
  translations: TextTranslation[] = [],
  meta: Pick<TextMeta, 'source' | 'storyId'> = {},
): TextDocument {
  const source = meta.source?.trim()
  return {
    id: uid('text'),
    title: title.trim(),
    body: body.trim(),
    ...(source ? { source } : {}),
    ...(meta.storyId ? { storyId: meta.storyId } : {}),
    marks,
    translations,
    glosses: [],
    createdAt: now,
  }
}

function resolveStory(
  current: AppData,
  meta: TextMeta,
  now: number,
): { stories: TextStory[]; storyId?: string } {
  const newTitle = meta.newStoryTitle?.trim()
  if (newTitle) {
    const existing = current.stories.find(
      (story) =>
        story.title.toLocaleLowerCase() === newTitle.toLocaleLowerCase(),
    )
    if (existing) return { stories: current.stories, storyId: existing.id }
    const story: TextStory = {
      id: uid('story'),
      title: newTitle,
      createdAt: now,
    }
    return { stories: [...current.stories, story], storyId: story.id }
  }

  if (meta.storyId && current.stories.some((story) => story.id === meta.storyId)) {
    return { stories: current.stories, storyId: meta.storyId }
  }
  return { stories: current.stories, storyId: undefined }
}

/** Добавляет текст в начало библиотеки и сразу связывает его с карточками. */
export function addText(
  current: AppData,
  title: string,
  body: string,
  now = Date.now(),
  meta: TextMeta = {},
): AppData {
  const cleanBody = body.trim()
  const cleanTitle = title.trim()
  const resolved = resolveStory(current, meta, now)
  const marks = buildTextMarks(
    cleanBody,
    cardsForTextSearch(current.cards, current.decks),
  )
  const text = createTextDocument(cleanTitle, cleanBody, now, marks, [], {
    source: meta.source,
    storyId: resolved.storyId,
  })
  return {
    ...current,
    stories: resolved.stories,
    texts: [text, ...current.texts],
  }
}

function remapTranslations(
  old: TextDocument,
  body: string,
): TextTranslation[] {
  if (old.body === body) return old.translations

  const oldSentences = splitSentences(old.body)
  const newSentences = splitSentences(body)
  const used = new Set<number>()
  const translations: TextTranslation[] = []

  for (const translation of old.translations) {
    const oldSentence = oldSentences.find(
      (sentence) =>
        sentence.start === translation.start && sentence.end === translation.end,
    )
    if (!oldSentence) continue
    const index = newSentences.findIndex(
      (sentence, position) =>
        !used.has(position) && sentence.text === oldSentence.text,
    )
    if (index === -1) continue
    used.add(index)
    translations.push({
      start: newSentences[index].start,
      end: newSentences[index].end,
      text: translation.text,
    })
  }

  return translations.sort((a, b) => a.start - b.start)
}

/** Обновляет текст, сохраняя переводы неизменившихся предложений. */
export function updateText(
  current: AppData,
  textId: string,
  changes: TextChanges,
): AppData {
  const old = current.texts.find((text) => text.id === textId)
  if (!old) return current

  const cleanTitle = changes.title.trim()
  const cleanBody = changes.body.trim()
  const source = changes.source?.trim() || undefined
  const resolved = resolveStory(current, changes, Date.now())
  const bodyChanged = old.body !== cleanBody
  const marks = bodyChanged
    ? buildTextMarks(
        cleanBody,
        cardsForTextSearch(current.cards, current.decks),
      )
    : old.marks
  const translations = remapTranslations(old, cleanBody)
  const glosses = bodyChanged
    ? (old.glosses ?? []).filter((entry) => cleanBody.includes(entry.term))
    : (old.glosses ?? [])

  const next: TextDocument = {
    ...old,
    title: cleanTitle,
    body: cleanBody,
    source,
    storyId: resolved.storyId,
    marks,
    translations,
    glosses,
  }

  return {
    ...current,
    stories: resolved.stories,
    texts: current.texts.map((text) => (text.id === textId ? next : text)),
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
