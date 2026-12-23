import { useI18n } from '../../lib/i18n-react'
import {
  QUEUE_STATUS_KEYS,
  type ImportQueueItem,
} from '../../lib/csv-import-utils'

interface ImportQueuePanelProps {
  queue: ImportQueueItem[]
  activeQueueId: string | null
  hasFile: boolean
  busy: boolean
  onApplySettings: () => void
  onClear: () => void
  onOpen: (item: ImportQueueItem) => void
}

/** Очередь файлов CSV-импорта: статусы, счётчики строк и переход к файлу. */
export function ImportQueuePanel({
  queue,
  activeQueueId,
  hasFile,
  busy,
  onApplySettings,
  onClear,
  onOpen,
}: ImportQueuePanelProps) {
  const { t } = useI18n()
  const importedQueueCount = queue.filter(
    (item) => item.status === 'imported' || item.status === 'error',
  ).length

  return (
    <section className="data-queue">
      <div className="data-queue-head">
        <div>
          <strong>{t('data.queueTitle')}</strong>
          <span>
            {t('data.queueProgress', {
              done: importedQueueCount,
              total: queue.length,
            })}
          </span>
        </div>
        <div className="data-queue-actions">
          {activeQueueId && queue.length > 1 && (
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={onApplySettings}
              disabled={busy}
            >
              {t('data.queueApplyAll')}
            </button>
          )}
          {!hasFile && (
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={onClear}
            >
              {t('data.queueClear')}
            </button>
          )}
        </div>
      </div>
      <div className="data-queue-list">
        {queue.map((item) => (
          <div
            className={`data-queue-item is-${item.status}`}
            key={item.id}
          >
            <div className="data-queue-item-main">
              <strong>{item.name}</strong>
              <span>
                {item.error
                  ? item.error
                  : t('data.rowsCount', { n: item.rowsCount })}{' '}
                · {t(QUEUE_STATUS_KEYS[item.status])}
              </span>
            </div>
            {item.status === 'pending' && (
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => onOpen(item)}
                disabled={busy}
              >
                {t('data.queueOpen')}
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
