import type { TemplateCheck } from '../../lib/analysis'
import type { CardTemplate } from '../../types'
import { useI18n } from '../../lib/i18n-react'
import { cardTemplateName } from '../../lib/card-templates'
import { Icon } from '../Icon'

interface TemplateCheckNoticeProps {
  check: TemplateCheck | null
  onChangeTemplate: (template: CardTemplate) => void
}

/** Предупреждения проверки шаблона: не тот класс слова, несколько классов, кандзи. */
export function TemplateCheckNotice({
  check,
  onChangeTemplate,
}: TemplateCheckNoticeProps) {
  const { t } = useI18n()

  if (check?.status === 'kanjiCount') {
    return (
      <div
        className="base-suggestion base-suggestion--warning"
        role="status"
        aria-live="polite"
      >
        <div className="base-suggestion-head">
          <Icon name="alert" size={14} />
          <strong>{t('cardForm.templateMismatch')}</strong>
        </div>
        <p className="base-suggestion-body">
          {t('cardForm.kanjiMismatchBody', {
            template: cardTemplateName(t, check.suggested),
          })}
        </p>
        <div className="base-suggestion-actions">
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={() => onChangeTemplate(check.suggested)}
          >
            {t('cardForm.templateMismatchAction', {
              template: cardTemplateName(t, check.suggested),
            })}
          </button>
        </div>
      </div>
    )
  }

  if (check?.status === 'suggestion') {
    return (
      <div
        className="base-suggestion base-suggestion--hint"
        role="status"
        aria-live="polite"
      >
        <div className="base-suggestion-head">
          <Icon name="bulb" size={14} />
          <strong>{t('cardForm.templateSuggestion')}</strong>
        </div>
        <p className="base-suggestion-body">
          {t('cardForm.templateSuggestionBody', {
            pos: t(`pos.${check.kind}`),
            template: cardTemplateName(t, check.suggested),
          })}
        </p>
        <div className="base-suggestion-actions">
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => onChangeTemplate(check.suggested)}
          >
            {t('cardForm.templateSuggestionAction', {
              template: cardTemplateName(t, check.suggested),
            })}
          </button>
        </div>
      </div>
    )
  }

  if (check?.status === 'mismatch') {
    return (
      <div
        className="base-suggestion base-suggestion--warning"
        role="status"
        aria-live="polite"
      >
        <div className="base-suggestion-head">
          <Icon name="alert" size={14} />
          <strong>{t('cardForm.templateMismatch')}</strong>
        </div>
        <p className="base-suggestion-body">
          {t('cardForm.templateMismatchBody', {
            pos: t(`pos.${check.kind}`),
            template: cardTemplateName(t, check.suggested),
          })}
        </p>
        <div className="base-suggestion-actions">
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={() => onChangeTemplate(check.suggested)}
          >
            {t('cardForm.templateMismatchAction', {
              template: cardTemplateName(t, check.suggested),
            })}
          </button>
        </div>
        <p className="field-hint">{t('cardForm.templateMismatchHint')}</p>
      </div>
    )
  }

  if (check?.status === 'ambiguous') {
    return (
      <div
        className="base-suggestion base-suggestion--warning"
        role="status"
        aria-live="polite"
      >
        <div className="base-suggestion-head">
          <Icon name="alert" size={14} />
          <strong>{t('cardForm.templateAmbiguous')}</strong>
        </div>
        <p className="base-suggestion-body">
          {t('cardForm.templateAmbiguousBody', {
            list: check.kinds.map((kind) => t(`pos.${kind}`)).join(', '),
          })}
        </p>
      </div>
    )
  }

  return null
}
