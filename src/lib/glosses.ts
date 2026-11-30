import type { AppData, TextGloss } from '../types'

/** Одно найденное вхождение пометки в текст. */
export interface TextGlossMatch {
  start: number
  end: number
  term: string
  gloss: string
}

/**
 * Добавляет или обновляет пометку к фрагменту текста.
 * Пустой перевод удаляет пометку.
 */
export function setTextGloss(
  current: AppData,
  textId: string,
  term: string,
  gloss: string | null,
): AppData {
  const cleanTerm = term.trim()
  if (!cleanTerm) return current
  const cleanGloss = gloss?.trim() ?? ''

  return {
    ...current,
    texts: current.texts.map((text) => {
      if (text.id !== textId) return text
      let found = false
      const glosses: TextGloss[] = []
      for (const entry of text.glosses ?? []) {
        if (entry.term !== cleanTerm) {
          glosses.push(entry)
          continue
        }
        found = true
        if (cleanGloss) glosses.push({ term: cleanTerm, gloss: cleanGloss })
      }
      if (!found && cleanGloss) {
        glosses.push({ term: cleanTerm, gloss: cleanGloss })
      }
      return { ...text, glosses }
    }),
  }
}

/**
 * Ищет все вхождения пометок. Совпадения не пересекаются:
 * при наложении побеждает более длинный фрагмент.
 */
export function findGlossMatches(
  text: string,
  glosses: TextGloss[],
): TextGlossMatch[] {
  const terms = glosses
    .map((entry) => ({
      term: entry.term.trim(),
      gloss: entry.gloss.trim(),
    }))
    .filter((entry) => entry.term && entry.gloss)
    .sort((a, b) => b.term.length - a.term.length)

  if (terms.length === 0 || !text) return []

  const matches: TextGlossMatch[] = []
  let index = 0

  while (index < text.length) {
    const found = terms.find((entry) => text.startsWith(entry.term, index))
    if (!found) {
      index += 1
      continue
    }
    matches.push({
      start: index,
      end: index + found.term.length,
      term: found.term,
      gloss: found.gloss,
    })
    index += found.term.length
  }

  return matches
}
