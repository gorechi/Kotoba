import type { KeyboardEvent, ReactNode } from 'react'
import { Icon } from './Icon'
import { Select } from './Select'

type FormsPanelMode = 'idle' | 'notice' | 'ready'

interface FormsPanelOption {
  value: string
  label: string
}

interface FormsPanelField {
  key: string
  label: string
  value: string
}

interface FormsPanelProps {
  title: string
  hint: string
  resetLabel: string
  canReset: boolean
  onReset: () => void
  classFieldId: string
  classLabel: string
  classHint: string
  classValue: string
  classOptions: FormsPanelOption[]
  onClassChange: (value: string) => void
  emptyLabel: string
  fields: FormsPanelField[]
  fieldIdPrefix: string
  onFieldChange: (key: string, value: string) => void
  /** Что показать вместо полей: ничего, предложение базовой формы или формы. */
  mode: FormsPanelMode
  notice?: ReactNode
  observedForms?: string[]
  observedTitle?: string
  onRemoveObserved?: (value: string) => void
  removeObservedTitle?: (value: string) => string
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void
}

/** Боковая колонка с редактируемыми формами слова. */
export function FormsPanel({
  title,
  hint,
  resetLabel,
  canReset,
  onReset,
  classFieldId,
  classLabel,
  classHint,
  classValue,
  classOptions,
  onClassChange,
  emptyLabel,
  fields,
  fieldIdPrefix,
  onFieldChange,
  mode,
  notice,
  observedForms,
  observedTitle,
  onRemoveObserved,
  removeObservedTitle,
  onKeyDown,
}: FormsPanelProps) {
  return (
    <div className="forms-panel" onKeyDown={onKeyDown}>
      <div className="forms-panel-head">
        <div>
          <h3>{title}</h3>
          {hint && <p className="field-hint">{hint}</p>}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={onReset}
          disabled={!canReset}
        >
          <Icon name="rotate" size={14} />
          {resetLabel}
        </button>
      </div>

      {mode === 'notice' && notice}

      {mode === 'idle' && emptyLabel && (
        <p className="empty-note">{emptyLabel}</p>
      )}

      {mode === 'ready' && (
        <>
          <div className="field">
            <label htmlFor={classFieldId}>{classLabel}</label>
            <Select
              id={classFieldId}
              value={classValue}
              onChange={(event) => onClassChange(event.target.value)}
            >
              {classOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            <p className="field-hint">{classHint}</p>
          </div>

          {observedForms && observedForms.length > 0 && (
            <div className="forms-observed">
              <h4>{observedTitle}</h4>
              <div className="forms-observed-list">
                {observedForms.map((value) => (
                  <span className="forms-observed-item" key={value}>
                    {value}
                    <button
                      type="button"
                      className="forms-observed-remove"
                      title={removeObservedTitle?.(value)}
                      aria-label={removeObservedTitle?.(value)}
                      onClick={() => onRemoveObserved?.(value)}
                    >
                      <Icon name="x" size={11} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {fields.length ? (
            <div className="forms-edit-grid">
              {fields.map((field) => {
                const inputId = `${fieldIdPrefix}-${field.key}`
                return (
                  <div className="field" key={field.key}>
                    <label htmlFor={inputId}>{field.label}</label>
                    <input
                      id={inputId}
                      className="jp-input"
                      value={field.value}
                      onChange={(event) =>
                        onFieldChange(field.key, event.target.value)
                      }
                      spellCheck={false}
                    />
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="empty-note">{emptyLabel}</p>
          )}
        </>
      )}
    </div>
  )
}
