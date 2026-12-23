import { useState } from 'react'
import { useI18n } from '../lib/i18n-react'
import { BackupPanel } from '../components/BackupPanel'
import { CsvExportPanel } from '../components/CsvExportPanel'
import { CsvImport } from '../components/CsvImport'
import { DeckTransferPanel } from '../components/DeckTransferPanel'
import { TrashPanel } from '../components/TrashPanel'

type DataTab = 'word' | 'kanji' | 'backup' | 'trash'

export function Data() {
  const { t } = useI18n()
  const [tab, setTab] = useState<DataTab>('word')

  return (
    <div className="page data-page">
      <header className="page-head">
        <div>
          <div className="eyebrow">{t('data.eyebrow')}</div>
          <h1>{t('data.title')}</h1>
          <p className="page-sub">{t('data.subtitle')}</p>
        </div>
      </header>

      <div className="segmented data-tabs">
        <button
          type="button"
          className={tab === 'word' ? 'active' : ''}
          onClick={() => setTab('word')}
        >
          {t('data.tabWords')}
        </button>
        <button
          type="button"
          className={tab === 'kanji' ? 'active' : ''}
          onClick={() => setTab('kanji')}
        >
          {t('data.tabKanji')}
        </button>
        <button
          type="button"
          className={tab === 'backup' ? 'active' : ''}
          onClick={() => setTab('backup')}
        >
          {t('data.tabBackup')}
        </button>
        <button
          type="button"
          className={tab === 'trash' ? 'active' : ''}
          onClick={() => setTab('trash')}
        >
          {t('data.tabTrash')}
        </button>
      </div>

      <div className="data-content">
        {tab === 'word' && <CsvImport key="word" initialTemplate="word" />}
        {tab === 'kanji' && <CsvImport key="kanji" initialTemplate="kanji" />}
        {tab === 'backup' && (
          <div className="data-stack">
            <CsvExportPanel />
            <DeckTransferPanel />
            <BackupPanel />
          </div>
        )}
        {tab === 'trash' && <TrashPanel />}
      </div>
    </div>
  )
}
