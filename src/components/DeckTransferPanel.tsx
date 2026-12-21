import { useEffect, useMemo, useRef, useState } from 'react'
import type { Card, CardTemplate } from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { deckTitle, isProtectedDeck } from '../lib/content'
import {
  CARD_TEMPLATES,
  cardTemplateName,
} from '../lib/card-templates'
import {
  applyDeckTransferImport,
  createDeckTransfer,
  findDeckTransferDuplicates,
  parseDeckTransfer,
  type DeckTransferDuplicateAction,
  type ParsedDeckTransfer,
} from '../lib/deck-transfer'
import type { DuplicateMatch } from '../lib/duplicates'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { Select } from './Select'

type ImportTargetMode = 'new' | 'existing'

/** Экспорт и импорт одной колоды в JSON с предпросмотром и дублями. */
export function DeckTransferPanel() {
  const { data, update, trackWork } = useStore()
  const { t } = useI18n()
  const fileRef = useRef<HTMLInputElement>(null)
  const duplicateRequestRef = useRef(0)
  const [selectedDeckId, setSelectedDeckId] = useState('')
  const [pending, setPending] = useState<ParsedDeckTransfer | null>(null)
  const [targetMode, setTargetMode] = useState<ImportTargetMode>('new')
  const [targetDeckId, setTargetDeckId] = useState('')
  const [selectedCardIds, setSelectedCardIds] = useState<Set<string>>(new Set())
  const [duplicateAction, setDuplicateAction] =
    useState<DeckTransferDuplicateAction>('skip')
  const [duplicateState, setDuplicateState] = useState<{
    pending: ParsedDeckTransfer | null
    matches: Array<DuplicateMatch | null>
    loading: boolean
  }>({ pending: null, matches: [], loading: false })
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const decks = useMemo(
    () =>
      [...data.decks].sort(
        (a, b) => Number(b.builtin) - Number(a.builtin) || a.createdAt - b.createdAt,
      ),
    [data.decks],
  )
  const importDecks = useMemo(
    () => decks.filter((deck) => !isProtectedDeck(deck)),
    [decks],
  )

  useEffect(() => {
    if (decks.some((deck) => deck.id === selectedDeckId)) return
    setSelectedDeckId(decks[0]?.id ?? '')
  }, [decks, selectedDeckId])

  useEffect(() => {
    if (targetMode !== 'existing') return
    if (importDecks.some((deck) => deck.id === targetDeckId)) return
    setTargetDeckId(importDecks[0]?.id ?? '')
  }, [importDecks, targetDeckId, targetMode])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    const request = duplicateRequestRef.current + 1
    duplicateRequestRef.current = request
    if (!pending) {
      setDuplicateState({ pending: null, matches: [], loading: false })
      return
    }
    setDuplicateState({
      pending,
      matches: pending.cards.map(() => null),
      loading: true,
    })
    let cancelled = false
    void findDeckTransferDuplicates(data.cards, pending.cards)
      .then((matches) => {
        if (cancelled || request !== duplicateRequestRef.current) return
        setDuplicateState({ pending, matches, loading: false })
      })
      .catch(() => {
        if (cancelled || request !== duplicateRequestRef.current) return
        setDuplicateState({
          pending,
          matches: pending.cards.map(() => null),
          loading: false,
        })
      })
    return () => {
      cancelled = true
    }
  }, [pending, data.cards])

  const selectedDeck = decks.find((deck) => deck.id === selectedDeckId)
  const selectedCards = selectedDeck
    ? data.cards.filter((card) => card.deckId === selectedDeck.id)
    : []

  const duplicateMatches = pending
    ? duplicateState.pending === pending
      ? duplicateState.matches
      : pending.cards.map(() => null)
    : []
  const duplicatesLoading =
    Boolean(pending) &&
    (duplicateState.pending !== pending || duplicateState.loading)
  const duplicateCount = duplicateMatches.filter(Boolean).length
  const selectedCount = pending
    ? pending.cards.filter((card) => selectedCardIds.has(card.id)).length
    : 0
  const templateCounts = useMemo(() => {
    if (!pending) return []
    const counts = new Map<CardTemplate, number>()
    for (const card of pending.cards) {
      counts.set(card.template, (counts.get(card.template) ?? 0) + 1)
    }
    return [...counts.entries()].sort(
      (left, right) =>
        CARD_TEMPLATES.indexOf(left[0]) - CARD_TEMPLATES.indexOf(right[0]),
    )
  }, [pending])
  const existingTargetValid = importDecks.some(
    (deck) => deck.id === targetDeckId,
  )

  const exportDeck = async () => {
    if (!selectedDeck) return
    setError(null)
    setNotice(null)
    const title = deckTitle(selectedDeck, t)
    const payload = createDeckTransfer(selectedDeck, selectedCards, title)
    const safeTitle = title.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'deck'

    if (window.kotoba?.exportData) {
      const path = await window.kotoba.exportData(
        payload,
        t('deckTransfer.exportDialog'),
        `${safeTitle}.kotoba-deck.json`,
      )
      if (path) setNotice(t('deckTransfer.noticeExported', { path }))
      return
    }

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${safeTitle}.kotoba-deck.json`
    anchor.click()
    URL.revokeObjectURL(url)
    setNotice(t('deckTransfer.noticeDownloaded'))
  }

  const acceptFile = (raw: unknown) => {
    const parsed = parseDeckTransfer(raw)
    if (!parsed) {
      setError(t('deckTransfer.importInvalid'))
      return
    }
    setError(null)
    setNotice(null)
    setTargetMode('new')
    setTargetDeckId('')
    setDuplicateAction('skip')
    setSelectedCardIds(new Set(parsed.cards.map((card) => card.id)))
    setPending(parsed)
  }

  const importDeck = async () => {
    setError(null)
    setNotice(null)
    if (window.kotoba?.importData) {
      const result = await window.kotoba.importData(t('deckTransfer.importDialog'))
      if (!result) return
      if (result.error || result.data === undefined) {
        setError(t('deckTransfer.importInvalid'))
        return
      }
      acceptFile(result.data)
      return
    }
    fileRef.current?.click()
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    try {
      acceptFile(JSON.parse(await file.text()))
    } catch {
      setError(t('deckTransfer.importInvalid'))
    }
  }

  const toggleCard = (cardId: string) => {
    setSelectedCardIds((current) => {
      const next = new Set(current)
      if (next.has(cardId)) next.delete(cardId)
      else next.add(cardId)
      return next
    })
  }

  const selectAll = () => {
    if (!pending) return
    setSelectedCardIds(new Set(pending.cards.map((card) => card.id)))
  }

  const selectNew = () => {
    if (!pending) return
    const next = new Set<string>()
    pending.cards.forEach((card, index) => {
      if (!duplicateMatches[index]) next.add(card.id)
    })
    setSelectedCardIds(next)
  }

  const duplicateLabel = (match: DuplicateMatch): string => {
    const deck = data.decks.find((item) => item.id === match.card.deckId)
    const deckName = deck ? deckTitle(deck, t) : ''
    return deckName
      ? t('data.duplicateOfDeck', {
          front: match.card.front,
          deck: deckName,
        })
      : t('data.duplicateOf', { front: match.card.front })
  }

  const duplicateReasonLabel = (match: DuplicateMatch): string =>
    t(
      match.reason === 'exact'
        ? 'data.duplicateReasonExact'
        : match.reason === 'lemma'
          ? 'data.duplicateReasonLemma'
          : 'data.duplicateReasonArticle',
    )

  const confirmImport = () => {
    if (
      !pending ||
      busy ||
      duplicatesLoading ||
      selectedCount === 0 ||
      (targetMode === 'existing' && !existingTargetValid)
    ) {
      return
    }
    setBusy(true)
    try {
      const duplicates = new Map<string, Card>()
      pending.cards.forEach((card, index) => {
        const match = duplicateMatches[index]
        if (match) duplicates.set(card.id, match.card)
      })
      const result = applyDeckTransferImport(data, pending, {
        target:
          targetMode === 'existing'
            ? { kind: 'existing', deckId: targetDeckId }
            : { kind: 'new' },
        selectedCardIds: [...selectedCardIds],
        duplicateAction,
        duplicates,
        existingNames: decks.map((deck) => deckTitle(deck, t)),
      })
      update(() => result.data)
      trackWork()
      const targetDeck =
        targetMode === 'existing'
          ? importDecks.find((deck) => deck.id === targetDeckId)
          : null
      const name = targetDeck ? deckTitle(targetDeck, t) : result.deckName
      setNotice(t('deckTransfer.noticeImported', { name }))
      setPending(null)
    } catch {
      setError(t('deckTransfer.importInvalidTarget'))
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

      <section className="panel deck-transfer-panel">
        <div className="panel-head">
          <div>
            <h2>{t('deckTransfer.title')}</h2>
            <p>{t('deckTransfer.subtitle')}</p>
          </div>
        </div>

        <div className="deck-transfer-grid">
          <div className="deck-transfer-block">
            <strong>{t('deckTransfer.exportTitle')}</strong>
            <p className="hint">{t('deckTransfer.exportSub')}</p>
            <div className="deck-transfer-controls">
              <Select
                value={selectedDeckId}
                aria-label={t('deckTransfer.exportSelect')}
                onChange={(event) => setSelectedDeckId(event.target.value)}
              >
                {decks.map((deck) => (
                  <option key={deck.id} value={deck.id}>
                    {deckTitle(deck, t)}
                  </option>
                ))}
              </Select>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => void exportDeck()}
                disabled={!selectedDeck}
              >
                <Icon name="download" size={16} />
                {t('deckTransfer.export')}
              </button>
            </div>
            {selectedDeck && (
              <p className="hint">
                {t('deckTransfer.exportCount', {
                  n: selectedCards.length,
                })}
              </p>
            )}
          </div>

          <div className="deck-transfer-block">
            <strong>{t('deckTransfer.importTitle')}</strong>
            <p className="hint">{t('deckTransfer.importSub')}</p>
            <div className="deck-transfer-controls">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => void importDeck()}
              >
                <Icon name="upload" size={16} />
                {t('deckTransfer.import')}
              </button>
            </div>
            <p className="hint">{t('deckTransfer.progressHint')}</p>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                void handleFile(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </div>
        </div>
      </section>

      {pending && (
        <Modal
          title={t('deckTransfer.importPreviewTitle')}
          onClose={() => {
            if (!busy) setPending(null)
          }}
          footer={
            <>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setPending(null)}
                disabled={busy}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={confirmImport}
                disabled={
                  busy ||
                  duplicatesLoading ||
                  selectedCount === 0 ||
                  (targetMode === 'existing' && !existingTargetValid)
                }
              >
                {busy ? t('deckTransfer.importBusy') : t('deckTransfer.importConfirm')}
              </button>
            </>
          }
        >
          <p className="modal-text">
            {t('deckTransfer.importPreview', {
              name: pending.deck.name,
              n: pending.cards.length,
            })}
          </p>

          <div className="deck-transfer-preview-summary">
            <span className="deck-transfer-preview-chip">
              {t('deckTransfer.previewTemplate', {
                template: cardTemplateName(t, pending.deck.defaultTemplate),
              })}
            </span>
            {templateCounts.map(([template, count]) => (
              <span
                className="deck-transfer-preview-chip"
                key={template}
              >
                {cardTemplateName(t, template)}: {count}
              </span>
            ))}
            {pending.invalidCards ? (
              <span className="deck-transfer-preview-chip is-warning">
                {t('deckTransfer.invalidCards', { n: pending.invalidCards })}
              </span>
            ) : null}
          </div>

          <div className="deck-transfer-import-options">
            <div className="field">
              <span>{t('deckTransfer.targetMode')}</span>
              <div className="segmented deck-transfer-target-switch">
                <button
                  type="button"
                  className={targetMode === 'new' ? 'active' : ''}
                  onClick={() => setTargetMode('new')}
                >
                  {t('data.newDeck')}
                </button>
                <button
                  type="button"
                  className={targetMode === 'existing' ? 'active' : ''}
                  onClick={() => setTargetMode('existing')}
                  disabled={importDecks.length === 0}
                >
                  {t('data.existingDeck')}
                </button>
              </div>
            </div>

            {targetMode === 'existing' && (
              <label className="field">
                <span>{t('deckTransfer.targetDeck')}</span>
                <Select
                  aria-label={t('deckTransfer.targetDeck')}
                  value={targetDeckId}
                  onChange={(event) => setTargetDeckId(event.target.value)}
                >
                  {importDecks.map((deck) => (
                    <option key={deck.id} value={deck.id}>
                      {deckTitle(deck, t)}
                    </option>
                  ))}
                </Select>
              </label>
            )}

            {targetMode === 'existing' && duplicateCount > 0 && (
              <label className="field">
                <span>{t('data.duplicateAction')}</span>
                <Select
                  aria-label={t('data.duplicateAction')}
                  value={duplicateAction}
                  onChange={(event) =>
                    setDuplicateAction(
                      event.target.value as DeckTransferDuplicateAction,
                    )
                  }
                >
                  <option value="skip">{t('data.duplicateSkip')}</option>
                  <option value="update">{t('data.duplicateUpdate')}</option>
                  <option value="add">{t('data.duplicateAdd')}</option>
                </Select>
              </label>
            )}
          </div>

          <div className="deck-transfer-preview-toolbar">
            <span>
              {t('deckTransfer.previewSelected', {
                selected: selectedCount,
                total: pending.cards.length,
              })}
            </span>
            <div className="deck-transfer-preview-actions">
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={selectAll}
                disabled={busy || pending.cards.length === 0}
              >
                {t('deckTransfer.selectAll')}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={selectNew}
                disabled={busy || duplicatesLoading || pending.cards.length === 0}
              >
                {t('deckTransfer.selectNew')}
              </button>
            </div>
          </div>

          {duplicatesLoading && (
            <p className="hint" role="status">
              {t('deckTransfer.duplicatesChecking')}
            </p>
          )}

          <div className="deck-transfer-preview-list">
            {pending.cards.map((card, index) => {
              const duplicate = duplicateMatches[index]
              return (
                <label
                  className={`deck-transfer-preview-card${
                    duplicate ? ' has-duplicate' : ''
                  }`}
                  key={card.id}
                >
                  <input
                    type="checkbox"
                    checked={selectedCardIds.has(card.id)}
                    disabled={busy}
                    onChange={() => toggleCard(card.id)}
                  />
                  <span className="deck-transfer-preview-main">
                    <strong>{card.front || t('common.untitled')}</strong>
                    <span>
                      {[
                        cardTemplateName(t, card.template),
                        card.reading,
                        card.meaning,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    {duplicate && (
                      <span className="deck-transfer-preview-duplicate">
                        {duplicateLabel(duplicate)} ·{' '}
                        {duplicateReasonLabel(duplicate)}
                      </span>
                    )}
                  </span>
                </label>
              )
            })}
          </div>

          <p className="hint">{t('deckTransfer.progressHint')}</p>
        </Modal>
      )}
    </>
  )
}
