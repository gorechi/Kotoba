import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import { createPortal } from 'react-dom'
import type { Card, Deck, TextGloss } from '../types'
import type { TextSentence } from '../lib/sentences'
import { useI18n } from '../lib/i18n-react'
import { writeClipboardText } from '../lib/clipboard'
import { cardMeaning, deckTitle } from '../lib/content'
import { cardsMatchingText } from '../lib/text-marks'
import { CardForm } from './CardForm'
import { GlossText } from './GlossText'
import { Icon } from './Icon'
import { KanjiCardForm } from './KanjiCardForm'
import { Modal } from './Modal'
import { Select } from './Select'
import { SpeakButton } from './SpeakButton'

interface TranslationWorkspaceProps {
  sentences: TextSentence[]
  translationFor: (sentence: TextSentence) => string
  onDraftChange: (sentence: TextSentence, value: string) => void
  searchCards: Card[]
  availableDecks: Deck[]
  preferredDecks: Deck[]
  decksById: Map<string, Deck>
  glosses: TextGloss[]
  showGlosses: boolean
  onToggleGlosses: () => void
  onSetGloss: (term: string, gloss: string | null) => void
}

interface TranslationRowProps {
  sentence: TextSentence
  translation: string
  index: number
  onDraftChange: (value: string) => void
  onNext: () => void
  searchCards: Card[]
  availableDecks: Deck[]
  preferredDecks: Deck[]
  decksById: Map<string, Deck>
  glosses: TextGloss[]
  showGlosses: boolean
  onSetGloss: (term: string, gloss: string | null) => void
}

interface LookupState {
  query: string
  cards: Card[]
}

interface MenuState {
  x: number
  y: number
  text: string
}

function TranslationRow({
  sentence,
  translation,
  index,
  onDraftChange,
  onNext,
  searchCards,
  availableDecks,
  preferredDecks,
  decksById,
  glosses,
  showGlosses,
  onSetGloss,
}: TranslationRowProps) {
  const { t } = useI18n()
  const [value, setValue] = useState(translation)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [lookup, setLookup] = useState<LookupState | null>(null)
  const [cardTarget, setCardTarget] = useState<{ word: string; front: string } | null>(
    null,
  )
  const [targetDeckId, setTargetDeckId] = useState('')
  const [cardForm, setCardForm] = useState<{ deckId: string; front: string } | null>(
    null,
  )
  const [cardError, setCardError] = useState<string | null>(null)
  const [createdCard, setCreatedCard] = useState<string | null>(null)
  const [glossEditor, setGlossEditor] = useState<{
    term: string
    value: string
  } | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const glossInputRef = useRef<HTMLInputElement>(null)
  const draftRef = useRef(onDraftChange)
  const lastSavedRef = useRef(translation)
  const valueRef = useRef(value)
  const focusedRef = useRef(false)
  draftRef.current = onDraftChange
  valueRef.current = value

  useEffect(() => {
    if (focusedRef.current) return
    setValue(translation)
    lastSavedRef.current = translation
  }, [translation])

  useEffect(() => {
    if (value === lastSavedRef.current) return
    const timer = window.setTimeout(() => {
      lastSavedRef.current = value
      draftRef.current(value)
    }, 700)
    return () => window.clearTimeout(timer)
  }, [value])

  useEffect(
    () => () => {
      if (valueRef.current === lastSavedRef.current) return
      draftRef.current(valueRef.current)
    },
    [],
  )

  useEffect(() => {
    if (!menu) return
    const close = (event: PointerEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return
      setMenu(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(null)
    }
    const onScroll = () => setMenu(null)
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [menu])

  const flush = () => {
    if (valueRef.current === lastSavedRef.current) return
    lastSavedRef.current = valueRef.current
    draftRef.current(valueRef.current)
  }

  const focusTranslation = () => {
    window.requestAnimationFrame(() => textareaRef.current?.focus())
  }

  const handleContextMenu = (event: ReactMouseEvent) => {
    const container = textRef.current
    const selected = window.getSelection()
    if (!container || !selected || selected.isCollapsed || selected.rangeCount === 0) {
      setMenu(null)
      return
    }
    const range = selected.getRangeAt(0)
    if (!container.contains(range.commonAncestorContainer)) {
      setMenu(null)
      return
    }
    const text = selected.toString().trim()
    if (!text) {
      setMenu(null)
      return
    }
    event.preventDefault()
    event.stopPropagation()
    setMenu({
      x: Math.min(window.innerWidth - 240, Math.max(8, event.clientX)),
      y: Math.min(window.innerHeight - 170, Math.max(8, event.clientY)),
      text,
    })
  }

  const copySelection = async () => {
    if (!menu) return
    await writeClipboardText(menu.text)
    setMenu(null)
  }

  const openGlossEditor = () => {
    if (!menu) return
    const existing = glosses.find((entry) => entry.term === menu.text)?.gloss ?? ''
    setGlossEditor({ term: menu.text, value: existing })
    setMenu(null)
  }

  const saveGloss = () => {
    if (!glossEditor) return
    const value = glossEditor.value.trim()
    if (!value) return
    onSetGloss(glossEditor.term, value)
    setGlossEditor(null)
  }

  const removeGloss = () => {
    if (!glossEditor) return
    onSetGloss(glossEditor.term, null)
    setGlossEditor(null)
  }

  const runLookup = () => {
    if (!menu) return
    setLookup({
      query: menu.text,
      cards: cardsMatchingText(menu.text, searchCards),
    })
    setCreatedCard(null)
    setMenu(null)
  }

  const openCardPicker = () => {
    if (!menu) return
    if (availableDecks.length === 0) {
      setCardError(t('texts.noCardDecks'))
      setMenu(null)
      return
    }
    const known = cardsMatchingText(menu.text, searchCards)[0]?.front
    setCardError(null)
    setCreatedCard(null)
    setTargetDeckId((preferredDecks[0] ?? availableDecks[0]).id)
    setCardTarget({ word: menu.text, front: known ?? menu.text })
    setMenu(null)
  }

  const startCard = () => {
    if (!cardTarget || !targetDeckId) return
    setCardForm({ deckId: targetDeckId, front: cardTarget.front })
    setCardTarget(null)
  }

  const handleCardSaved = (card: Card) => {
    setCardForm(null)
    setCreatedCard(card.front)
    setLookup({ query: card.front, cards: [card] })
    focusTranslation()
  }

  const closeCardForm = () => {
    setCardForm(null)
    focusTranslation()
  }

  const hasTools = Boolean(lookup || createdCard || cardTarget || cardError)

  return (
    <>
      <div className="translation-workspace-row">
        <div className="translation-workspace-jp">
          <div className="translation-workspace-index">
            <span className="translation-workspace-number">{index + 1}</span>
            <SpeakButton
              text={sentence.text}
              size={15}
              className="translation-workspace-speak"
              label={t('texts.speakSentence')}
            />
          </div>
          <div
            ref={textRef}
            className="translation-workspace-text"
            data-local-context-menu
            onContextMenu={handleContextMenu}
          >
            <GlossText text={sentence.text} glosses={showGlosses ? glosses : []} />
          </div>
        </div>

        <textarea
          ref={textareaRef}
          className="translation-workspace-input"
          data-translation-index={index}
          aria-label={`${t('texts.translationLabel')} ${index + 1}`}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onFocus={() => {
            focusedRef.current = true
          }}
          onBlur={() => {
            focusedRef.current = false
            flush()
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            if (
              event.key === 'Enter' &&
              !event.shiftKey &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.altKey
            ) {
              event.preventDefault()
              flush()
              onNext()
            }
          }}
          placeholder={t('texts.translationPlaceholder')}
          rows={3}
        />

        {hasTools && (
          <div className="translation-workspace-tools">
            {lookup && (
              <section className="translation-lookup">
                <div className="translation-lookup-head">
                  <strong>
                    {t('texts.lookupResults', { word: lookup.query })}
                  </strong>
                  <span className="translation-lookup-head-actions">
                    <span className="badge badge-soft">{lookup.cards.length}</span>
                    <button
                      type="button"
                      className="icon-btn translation-lookup-close"
                      onClick={() => setLookup(null)}
                      aria-label={t('common.close')}
                      title={t('common.close')}
                    >
                      <Icon name="x" size={14} />
                    </button>
                  </span>
                </div>
                {lookup.cards.length === 0 ? (
                  <p className="empty-note">{t('texts.lookupEmpty')}</p>
                ) : (
                  <ul className="translation-lookup-list">
                    {lookup.cards.map((card) => {
                      const deck = decksById.get(card.deckId)
                      return (
                        <li key={card.id} className="translation-lookup-item">
                          <div className="translation-lookup-card">
                            <strong>{card.front}</strong>
                            {card.reading && <span>{card.reading}</span>}
                          </div>
                          <p>{cardMeaning(card, t) || t('browser.noValue')}</p>
                          <span className="translation-lookup-deck">
                            {deck ? deckTitle(deck, t) : t('trash.unknownDeck')}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )}

            {createdCard && (
              <p className="translation-card-created" role="status">
                {t('texts.cardCreated', { word: createdCard })}
              </p>
            )}

            {cardTarget && (
              <section className="translation-card-create">
                <div className="translation-card-create-head">
                  <strong>{t('texts.createCardTitle')}</strong>
                  <span className="translation-card-word">
                    {cardTarget.front}
                  </span>
                </div>
                <div className="translation-card-create-row">
                  <div className="field">
                    <label htmlFor={`translation-card-deck-${index}`}>
                      {t('texts.createCardDeck')}
                    </label>
                    <Select
                      id={`translation-card-deck-${index}`}
                      value={targetDeckId}
                      onChange={(event) => setTargetDeckId(event.target.value)}
                    >
                      {availableDecks.map((deck) => (
                        <option key={deck.id} value={deck.id}>
                          {deckTitle(deck, t)}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="translation-card-create-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => setCardTarget(null)}
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      onClick={startCard}
                      disabled={!targetDeckId}
                    >
                      {t('texts.createCardContinue')}
                    </button>
                  </div>
                </div>
              </section>
            )}

            {cardError && <p className="form-error">{cardError}</p>}
          </div>
        )}
      </div>

      {createPortal(
        menu && (
          <div
            ref={menuRef}
            className="context-menu translation-lookup-menu"
            style={{ left: menu.x, top: menu.y }}
          >
            <button
              type="button"
              className="context-menu-item"
              onClick={() => void copySelection()}
            >
              <span>{t('contextMenu.copy')}</span>
              <kbd>Ctrl+C</kbd>
            </button>
            <div className="context-menu-separator" role="separator" />
            <button
              type="button"
              className="context-menu-item"
              onClick={openGlossEditor}
            >
              <span>{t('texts.glossAction')}</span>
              <Icon name="bookmark" size={14} />
            </button>
            <button
              type="button"
              className="context-menu-item"
              onClick={runLookup}
            >
              <span>{t('texts.lookupCards')}</span>
              <Icon name="search" size={14} />
            </button>
            <button
              type="button"
              className="context-menu-item"
              onClick={openCardPicker}
            >
              <span>{t('texts.createCard')}</span>
              <Icon name="plus" size={14} />
            </button>
          </div>
        ),
        document.body,
      )}

      {glossEditor && (
        <Modal
          title={t('texts.glossTitle')}
          onClose={() => setGlossEditor(null)}
          initialFocusRef={glossInputRef}
          footer={
            <>
              {glosses.some((entry) => entry.term === glossEditor.term) && (
                <button
                  type="button"
                  className="btn btn-danger-ghost gloss-editor-remove"
                  onClick={removeGloss}
                >
                  {t('texts.glossRemove')}
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setGlossEditor(null)}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={saveGloss}
                disabled={!glossEditor.value.trim()}
              >
                {t('common.save')}
              </button>
            </>
          }
        >
          <div className="gloss-editor">
            <p className="gloss-editor-term">{glossEditor.term}</p>
            <div className="field">
              <label htmlFor={`translation-gloss-${index}`}>
                {t('texts.glossLabel')}
              </label>
              <input
                id={`translation-gloss-${index}`}
                ref={glossInputRef}
                value={glossEditor.value}
                onChange={(event) =>
                  setGlossEditor({ ...glossEditor, value: event.target.value })
                }
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    saveGloss()
                  }
                }}
                placeholder={t('texts.glossPlaceholder')}
              />
            </div>
            <p className="gloss-editor-hint">{t('texts.glossHint')}</p>
          </div>
        </Modal>
      )}

      {cardForm &&
        (() => {
          const deck = decksById.get(cardForm.deckId)
          if (!deck) return null
          return deck.kind === 'kanji' ? (
            <KanjiCardForm
              deckId={cardForm.deckId}
              initialFront={cardForm.front}
              initialNote={sentence.text}
              onSaved={handleCardSaved}
              onClose={closeCardForm}
            />
          ) : (
            <CardForm
              deckId={cardForm.deckId}
              initialFront={cardForm.front}
              initialNote={sentence.text}
              onSaved={handleCardSaved}
              onClose={closeCardForm}
            />
          )
        })()}
    </>
  )
}

export function TranslationWorkspace({
  sentences,
  translationFor,
  onDraftChange,
  searchCards,
  availableDecks,
  preferredDecks,
  decksById,
  glosses,
  showGlosses,
  onToggleGlosses,
  onSetGloss,
}: TranslationWorkspaceProps) {
  const { t } = useI18n()
  const [previewOpen, setPreviewOpen] = useState(false)
  const workspaceRef = useRef<HTMLDivElement>(null)
  const translatedCount = sentences.filter((sentence) =>
    translationFor(sentence),
  ).length
  const percent = sentences.length
    ? Math.round((translatedCount / sentences.length) * 100)
    : 0

  const focusRow = (index: number) => {
    const input = workspaceRef.current?.querySelector<HTMLTextAreaElement>(
      `[data-translation-index="${index}"]`,
    )
    if (!input) return
    input.focus()
    input.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  }

  return (
    <>
      <div className="translation-workspace" ref={workspaceRef}>
        <div className="translation-toolbar">
          <div className="translation-progress">
            <div className="translation-progress-head">
              <span>
                {t('texts.translationProgress', {
                  done: translatedCount,
                  total: sentences.length,
                })}
              </span>
              <div className="translation-progress-actions">
                <button
                  type="button"
                  className={`text-marks-icon is-inline${showGlosses ? ' is-on' : ''}`}
                  aria-pressed={showGlosses}
                  aria-label={t('texts.glossMarks')}
                  title={t('texts.toggleGlossMarks')}
                  onClick={onToggleGlosses}
                >
                  <Icon name="eye" size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  onClick={() => setPreviewOpen(true)}
                >
                  <Icon name="expand" size={14} />
                  {t('texts.previewTranslation')}
                </button>
              </div>
            </div>
            <div
              className="translation-progress-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
          </div>
        </div>

        <div className="translation-workspace-head" aria-hidden="true">
          <span>{t('texts.original')}</span>
          <span>{t('texts.translationLabel')}</span>
        </div>

        <div className="translation-workspace-list">
          {sentences.map((sentence, index) => (
            <TranslationRow
              key={`${sentence.start}-${sentence.end}`}
              sentence={sentence}
              translation={translationFor(sentence)}
              index={index}
              onDraftChange={(value) => onDraftChange(sentence, value)}
              onNext={() => focusRow(index + 1)}
              searchCards={searchCards}
              availableDecks={availableDecks}
              preferredDecks={preferredDecks}
              decksById={decksById}
              glosses={glosses}
              showGlosses={showGlosses}
              onSetGloss={onSetGloss}
            />
          ))}
        </div>
      </div>

      {previewOpen && (
        <Modal
          title={t('texts.previewTranslationTitle')}
          onClose={() => setPreviewOpen(false)}
          wide
          footer={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setPreviewOpen(false)}
            >
              {t('common.close')}
            </button>
          }
        >
          <div className="translation-preview">
            {buildPreviewParagraphs(sentences, translationFor).map(
              (paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ),
            )}
          </div>
        </Modal>
      )}
    </>
  )
}

function buildPreviewParagraphs(
  sentences: TextSentence[],
  translationFor: (sentence: TextSentence) => string,
): string[] {
  const paragraphs: string[] = []
  let current: string[] = []

  for (const sentence of sentences) {
    if (sentence.paragraphStart && current.length > 0) {
      paragraphs.push(current.join(' '))
      current = []
    }
    current.push(translationFor(sentence).trim() || '…')
  }

  if (current.length > 0) paragraphs.push(current.join(' '))
  return paragraphs
}
