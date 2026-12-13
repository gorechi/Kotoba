import type { Card, DuplicateAction } from '../types'

export interface DuplicateForms {
  kanaForm?: string
  kanjiForm?: string
}

function normalizeValue(value: string | undefined): string {
  return (value ?? '').trim().normalize('NFC')
}

/**
 * Карточки с тем же написанием или той же каной/кандзи-формой.
 * Разные значения одного слова не различаются: решение остаётся за пользователем.
 */
export function findDuplicateCards(
  cards: Card[],
  front: string,
  forms: DuplicateForms = {},
): Card[] {
  const value = normalizeValue(front)
  const known = new Set(
    [value, normalizeValue(forms.kanaForm), normalizeValue(forms.kanjiForm)].filter(
      Boolean,
    ),
  )
  if (known.size === 0) return []
  return cards.filter((card) => {
    const values = [
      card.front,
      card.kanaForm ?? '',
      card.kanjiForm ?? '',
    ]
    return values.some((item) => known.has(normalizeValue(item)))
  })
}

type DuplicateOutcome = 'create' | 'ask' | 'deny'

/** Что делать с найденными дубликатами при текущей настройке. */
export function duplicateOutcome(
  duplicates: Card[],
  action: DuplicateAction,
): DuplicateOutcome {
  if (duplicates.length === 0 || action === 'ignore') return 'create'
  return action === 'deny' ? 'deny' : 'ask'
}
