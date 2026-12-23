import type { ImportNotice as ImportNoticeData } from '../../lib/csv-import-utils'
import { useI18n } from '../../lib/i18n-react'
import { Icon } from '../Icon'

interface ImportNoticeProps {
  notice: ImportNoticeData
  canUndo: boolean
  onUndo: () => void
  onClose: () => void
}

/** Уведомление об импорте с отменой и закрытием. */
export function ImportNotice({
  notice,
  canUndo,
  onUndo,
  onClose,
}: ImportNoticeProps) {
  const { t } = useI18n()

  return (
    <div className="notice import-notice" role="status">
      <Icon name="check" size={15} />
      <span className="import-notice-text">{notice.text}</span>
      {notice.undo && canUndo && (
        <button type="button" className="import-notice-undo" onClick={onUndo}>
          <Icon name="rotate" size={14} />
          {t('settings.undoImport')}
        </button>
      )}
      <button
        type="button"
        className="notice-close"
        aria-label={t('common.close')}
        onClick={onClose}
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  )
}
