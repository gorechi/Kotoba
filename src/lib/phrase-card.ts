import type { PhrasePoliteness } from '../types'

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
