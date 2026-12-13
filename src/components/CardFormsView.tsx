import type { Card, StudyScript } from '../types'
import { useI18n } from '../lib/i18n-react'
import { cardFormBase } from '../lib/card-display'
import {
  COMPACT_VERB_FORM_KEYS,
  VERB_CLASS_LABEL_KEYS,
  detectVerbClass,
  resolveVerbForms,
} from '../lib/verb-forms'
import {
  ADJECTIVE_CLASS_LABEL_KEYS,
  COMPACT_ADJECTIVE_FORM_KEYS,
  adjectiveFormDefs,
  detectAdjectiveClass,
  resolveAdjectiveForms,
} from '../lib/adjective-forms'

interface CardFormsViewProps {
  card: Card
  compact?: boolean
  /** Крупный вариант для правой колонки просмотра. */
  panel?: boolean
  /** В какой письменности показывать формы. */
  scriptMode?: StudyScript
}

interface DisplayForm {
  key: string
  labelKey: string
  value: string
}

/** Справочный блок форм глагола или прилагательного. */
export function CardFormsView({
  card,
  compact = false,
  panel = false,
  scriptMode = 'kanji',
}: CardFormsViewProps) {
  const { t } = useI18n()
  const base = cardFormBase(card, scriptMode)
  if (!base.trim()) return null
  const overrides = base === card.front ? card.verbForms : undefined

  let title: string
  let classLabel: string
  let forms: DisplayForm[]

  if (card.template === 'verb') {
    const verbClass = card.verbClass ?? detectVerbClass(base, card.reading)
    title = t('verbForm.title')
    classLabel = t(VERB_CLASS_LABEL_KEYS[verbClass])
    forms = resolveVerbForms(
      base,
      verbClass,
      overrides,
      card.reading,
    ).filter(
      (form) =>
        (form.key !== 'dictionary' || form.value.trim() !== base) &&
        (!compact || COMPACT_VERB_FORM_KEYS.includes(form.key)),
    )
  } else if (card.template === 'adjective') {
    const adjectiveClass =
      card.adjectiveClass ?? detectAdjectiveClass(base)
    const allowed = new Set(adjectiveFormDefs(adjectiveClass).map((f) => f.key))
    title = t('adjectiveForm.title')
    classLabel = t(ADJECTIVE_CLASS_LABEL_KEYS[adjectiveClass])
    forms = resolveAdjectiveForms(
      base,
      adjectiveClass,
      base === card.front ? card.adjectiveForms : undefined,
    ).filter(
      (form) =>
        (allowed.has(form.key) || form.key === 'dictionary') &&
        (form.key !== 'dictionary' || form.value.trim() !== base) &&
        (!compact ||
          COMPACT_ADJECTIVE_FORM_KEYS[adjectiveClass].includes(form.key)),
    )
  } else {
    return null
  }

  return (
    <section
      className={`card-forms${compact ? ' card-forms--compact' : ''}${
        panel ? ' card-forms--panel' : ''
      }`}
      aria-label={title}
    >
      <div className="card-forms-head">
        <span className="card-forms-title">{title}</span>
        <span className="card-forms-class">{classLabel}</span>
      </div>

      {!compact && card.observedForms && card.observedForms.length > 0 && (
        <div className="card-forms-observed">
          <span className="card-forms-observed-label">
            {t('cardForm.observedForms')}
          </span>
          <div className="card-forms-observed-list">
            {card.observedForms.map((form) => (
              <span key={form}>{form}</span>
            ))}
          </div>
        </div>
      )}

      <div className="card-forms-grid">
        {forms.map((form) => (
          <div className="card-forms-item" key={form.key}>
            <span>{t(form.labelKey)}</span>
            <strong>{form.value}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}
