import type { Card, PhrasePoliteness } from '../types'

export const PHRASE_POLITENESS_OPTIONS: {
  value: PhrasePoliteness
  labelKey: string
}[] = [
  { value: 'neutral', labelKey: 'phraseForm.politenessNeutral' },
  { value: 'polite', labelKey: 'phraseForm.politenessPolite' },
  { value: 'rough', labelKey: 'phraseForm.politenessRough' },
]

export function phrasePolitenessLabelKey(value: PhrasePoliteness): string {
  return (
    PHRASE_POLITENESS_OPTIONS.find((option) => option.value === value)
      ?.labelKey ?? 'phraseForm.politenessNeutral'
  )
}

/** Ключ сравнения фраз: без крайних кавычек, пробелов и конечной пунктуации. */
export function normalizePhraseText(value: string): string {
  return value
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^[\s「『（(]+/u, '')
    .replace(/[\s。、！？!?…」』）)]+$/u, '')
}

/** Существующие карточки-фразы с той же нормализованной записью. */
export function findPhraseCardDuplicates(
  cards: Card[],
  phrase: string,
): Card[] {
  const key = normalizePhraseText(phrase)
  if (!key) return []
  return cards.filter(
    (card) =>
      card.template === 'phrase' &&
      normalizePhraseText(card.front) === key,
  )
}
