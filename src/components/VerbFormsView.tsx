import type { Card } from '../types'
import { useI18n } from '../lib/i18n-react'
import {
  COMPACT_VERB_FORM_KEYS,
  VERB_CLASS_LABEL_KEYS,
  detectVerbClass,
  resolveVerbForms,
} from '../lib/verb-forms'

interface VerbFormsViewProps {
  card: Card
  compact?: boolean
}

/** Справочный блок форм глагола для предпросмотра и оборота карточки. */
export function VerbFormsView({ card, compact = false }: VerbFormsViewProps) {
  const { t } = useI18n()
  if (card.template !== 'verb' || !card.front.trim()) return null

  const verbClass = card.verbClass ?? detectVerbClass(card.front, card.reading)
  const forms = resolveVerbForms(
    card.front,
    verbClass,
    card.verbForms,
    card.reading,
  )
  const visibleForms = forms.filter(
    (form) =>
      form.key !== 'dictionary' &&
      (!compact || COMPACT_VERB_FORM_KEYS.includes(form.key)),
  )

  return (
    <section className={`verb-forms${compact ? ' verb-forms--compact' : ''}`}>
      <div className="verb-forms-head">
        <span className="verb-forms-title">{t('verbForm.title')}</span>
        <span className="verb-forms-class">
          {t(VERB_CLASS_LABEL_KEYS[verbClass])}
        </span>
      </div>
      <div className="verb-forms-grid">
        {visibleForms.map((form) => (
          <div className="verb-form-item" key={form.key}>
            <span>{t(form.labelKey)}</span>
            <strong>{form.value}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}
