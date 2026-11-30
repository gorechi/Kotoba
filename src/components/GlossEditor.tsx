import { useRef, useState } from 'react'
import { useI18n } from '../lib/i18n-react'
import { Modal } from './Modal'

interface GlossEditorProps {
  term: string
  initialValue: string
  canRemove: boolean
  onSave: (value: string) => void
  onRemove: () => void
  onClose: () => void
}

/** Окно создания и изменения пометки к фрагменту текста. */
export function GlossEditor({
  term,
  initialValue,
  canRemove,
  onSave,
  onRemove,
  onClose,
}: GlossEditorProps) {
  const { t } = useI18n()
  const [value, setValue] = useState(initialValue)
  const inputRef = useRef<HTMLInputElement>(null)

  const save = () => {
    const clean = value.trim()
    if (!clean) return
    onSave(clean)
  }

  return (
    <Modal
      title={t('texts.glossTitle')}
      onClose={onClose}
      initialFocusRef={inputRef}
      footer={
        <>
          {canRemove && (
            <button
              type="button"
              className="btn btn-danger-ghost gloss-editor-remove"
              onClick={onRemove}
            >
              {t('texts.glossRemove')}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={save}
            disabled={!value.trim()}
          >
            {t('common.save')}
          </button>
        </>
      }
    >
      <div className="gloss-editor">
        <p className="gloss-editor-term">{term}</p>
        <div className="field">
          <label htmlFor="text-gloss-value">{t('texts.glossLabel')}</label>
          <input
            id="text-gloss-value"
            ref={inputRef}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'Enter') {
                event.preventDefault()
                save()
              }
            }}
            placeholder={t('texts.glossPlaceholder')}
          />
        </div>
        <p className="gloss-editor-hint">{t('texts.glossHint')}</p>
      </div>
    </Modal>
  )
}
