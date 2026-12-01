import type { Card } from '../types'
import { CardForm } from './CardForm'

interface KanjiCardFormProps {
  deckId: string
  card?: Card | null
  initialFront?: string
  initialNote?: string
  onSaved?: (card: Card) => void
  onClose: () => void
}

/** Совместимая обёртка: форма карточки с шаблоном кандзи. */
export function KanjiCardForm(props: KanjiCardFormProps) {
  return <CardForm {...props} initialTemplate="kanji" />
}
