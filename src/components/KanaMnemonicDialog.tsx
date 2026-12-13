import { useState } from 'react'
import { useI18n } from '../lib/i18n-react'
import { Modal } from './Modal'

interface KanaMnemonicDialogProps {
  kana: string
  romaji: string
  mnemonic: string
  note: string
  onSave: (mnemonic: string, note: string) => void
  onClose: () => void
}

/** Ограниченный редактор системного знака: только мнемоника и заметка. */
export function KanaMnemonicDialog({
  kana,
  romaji,
  mnemonic: initialMnemonic,
  note: initialNote,
  onSave,
  onClose,
}: KanaMnemonicDialogProps) {
  const { t } = useI18n()
  const [mnemonic, setMnemonic] = useState(initialMnemonic)
  const [note, setNote] = useState(initialNote)

  return (
    <Modal
      title={t('kanaMap.editTitle', { kana })}
      subtitle={`${kana} (${romaji})`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onSave(mnemonic, note)}
          >
            {t('common.save')}
          </button>
        </>
      }
    >
      <div className="form">
        <div className="field">
          <label htmlFor="kana-mnemonic">{t('kanaMap.mnemonicLabel')}</label>
          <textarea
            id="kana-mnemonic"
            value={mnemonic}
            onChange={(event) => setMnemonic(event.target.value)}
            placeholder={t('kanaMap.mnemonicPlaceholder')}
            rows={4}
            maxLength={600}
          />
        </div>
        <div className="field">
          <label htmlFor="kana-note">{t('kanaMap.noteLabel')}</label>
          <textarea
            id="kana-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t('kanaMap.notePlaceholder')}
            rows={2}
            maxLength={300}
          />
        </div>
        <p className="hint">{t('kanaMap.editHint')}</p>
      </div>
    </Modal>
  )
}
