import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { deckTitle } from '../lib/content'
import { exportCardsToCsv } from '../lib/csv-export'
import { Icon } from './Icon'
import { Select } from './Select'

/** Экспорт одной колоды или всех карточек в CSV, совместимый с импортом. */
export function CsvExportPanel() {
  const { data } = useStore()
  const { t } = useI18n()
  const [selectedDeckId, setSelectedDeckId] = useState('all')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const decks = useMemo(
    () =>
      [...data.decks].sort(
        (a, b) => Number(b.builtin) - Number(a.builtin) || a.createdAt - b.createdAt,
      ),
    [data.decks],
  )

  useEffect(() => {
    if (selectedDeckId === 'all') return
    if (decks.some((deck) => deck.id === selectedDeckId)) return
    setSelectedDeckId('all')
  }, [decks, selectedDeckId])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const selectedDeck =
    selectedDeckId === 'all'
      ? undefined
      : decks.find((deck) => deck.id === selectedDeckId)

  const cards = useMemo(() => {
    if (!selectedDeck) {
      const deckOrder = new Map(decks.map((deck, index) => [deck.id, index]))
      return [...data.cards].sort(
        (a, b) =>
          (deckOrder.get(a.deckId) ?? decks.length) -
            (deckOrder.get(b.deckId) ?? decks.length) ||
          a.order - b.order ||
          a.createdAt - b.createdAt,
      )
    }
    return data.cards
      .filter((card) => card.deckId === selectedDeck.id)
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
  }, [data.cards, decks, selectedDeck])

  const exportCsv = async () => {
    if (busy || cards.length === 0) return
    setBusy(true)
    setError(null)
    setNotice(null)
    const safeTitle = selectedDeck
      ? selectedDeck.name.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'deck'
      : 'kotoba-cards'
    const filename = `${safeTitle}.csv`

    try {
      const content = exportCardsToCsv(cards)
      if (window.kotoba?.exportText) {
        const path = await window.kotoba.exportText(
          content,
          t('csvExport.exportDialog'),
          filename,
        )
        if (path) setNotice(t('csvExport.noticeExported', { path }))
        return
      }

      const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filename
      anchor.click()
      URL.revokeObjectURL(url)
      setNotice(t('csvExport.noticeDownloaded'))
    } catch {
      setError(t('csvExport.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {(notice || error) && (
        <div className="backup-notices">
          {notice && (
            <p className="notice">
              <Icon name="check" size={15} />
              <span>{notice}</span>
            </p>
          )}
          {error && <p className="form-error">{error}</p>}
        </div>
      )}

      <section className="panel csv-export-panel">
        <div className="panel-head">
          <div>
            <h2>{t('csvExport.title')}</h2>
            <p>{t('csvExport.subtitle')}</p>
          </div>
        </div>

        <div className="deck-transfer-controls csv-export-controls">
          <Select
            aria-label={t('csvExport.target')}
            value={selectedDeckId}
            onChange={(event) => setSelectedDeckId(event.target.value)}
          >
            <option value="all">{t('csvExport.allCards')}</option>
            {decks.map((deck) => (
              <option key={deck.id} value={deck.id}>
                {deckTitle(deck, t)}
              </option>
            ))}
          </Select>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => void exportCsv()}
            disabled={busy || cards.length === 0}
          >
            <Icon name="download" size={16} />
            {t('csvExport.export')}
          </button>
        </div>
        <p className="hint">{t('csvExport.count', { n: cards.length })}</p>
        <p className="hint">{t('csvExport.formatHint')}</p>
      </section>
    </>
  )
}
