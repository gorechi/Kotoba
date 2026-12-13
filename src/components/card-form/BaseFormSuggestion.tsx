import type { BaseFormCandidate } from '../../lib/analysis'
import { useI18n } from '../../lib/i18n-react'
import { Icon } from '../Icon'

interface BaseFormSuggestionProps {
  kind: 'verb' | 'adjective'
  candidates: BaseFormCandidate[]
  selected: number
  onSelect: (index: number) => void
  onAccept: () => void
  onKeep: () => void
  transcriptionFor: (kana: string) => string
}

/** Подсказка базовой формы глагола или прилагательного. */
export function BaseFormSuggestion({
  kind,
  candidates,
  selected,
  onSelect,
  onAccept,
  onKeep,
  transcriptionFor,
}: BaseFormSuggestionProps) {
  const { t } = useI18n()
  if (candidates.length === 0) return null

  const first = candidates[0]

  return (
    <div className="base-suggestion" role="status" aria-live="polite">
      <div className="base-suggestion-head">
        <Icon name="sparkles" size={14} />
        <strong>
          {t(
            kind === 'verb'
              ? 'cardForm.baseSuggestionVerb'
              : 'cardForm.baseSuggestionAdjective',
          )}
        </strong>
      </div>

      {candidates.length > 1 ? (
        <div
          className="base-suggestion-options"
          role="radiogroup"
          aria-label={t('cardForm.baseChoose')}
        >
          {candidates.map((candidate, index) => (
            <label
              key={candidate.base}
              className={`base-suggestion-option${
                index === selected ? ' is-selected' : ''
              }`}
              onClick={() => onSelect(index)}
            >
              <input
                type="radio"
                name="base-form-suggestion"
                checked={index === selected}
                onChange={() => onSelect(index)}
              />
              <span>{candidate.base}</span>
              {candidate.reading && (
                <small>{transcriptionFor(candidate.reading)}</small>
              )}
            </label>
          ))}
        </div>
      ) : (
        <div className="base-suggestion-value">
          <span>{first.base}</span>
          {first.reading && <small>{transcriptionFor(first.reading)}</small>}
        </div>
      )}

      <div className="base-suggestion-actions">
        <button
          type="button"
          className="btn btn-primary btn-small"
          onClick={onAccept}
        >
          {candidates.length > 1
            ? t('cardForm.baseUseSelected')
            : t('cardForm.baseUse', { base: first.base })}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={onKeep}
        >
          {t('cardForm.baseKeep')}
        </button>
      </div>
      <p className="field-hint">{t('cardForm.baseHint')}</p>
    </div>
  )
}
