import type { KeyboardEvent } from 'react'
import { Icon } from './Icon'
import { Select } from './Select'

export interface FormsPanelOption {
  value: string
  label: string
}

export interface FormsPanelField {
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
  onKeyDown,
}: FormsPanelProps) {
  return (
    <div className="forms-panel" onKeyDown={onKeyDown}>
      <div className="forms-panel-head">
        <div>
          <h3>{title}</h3>
          <p className="field-hint">{hint}</p>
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
    </div>
  )
}
