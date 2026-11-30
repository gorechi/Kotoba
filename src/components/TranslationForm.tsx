import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import { createPortal } from 'react-dom'
import type { Card } from '../types'
import type { TextSentence } from '../lib/sentences'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { cardMeaning, deckTitle, isProtectedDeck } from '../lib/content'
import { cardsForTextSearch, cardsMatchingText } from '../lib/text-marks'
import { speakJa } from '../lib/tts'
import { CardForm } from './CardForm'
import { Icon } from './Icon'
import { KanjiCardForm } from './KanjiCardForm'
import { Modal } from './Modal'
import { Select } from './Select'

interface TranslationFormProps {
  sentence: TextSentence
  translation: string
  /** Номер предложения, начиная с единицы. */
  position?: number
  total?: number
  previous?: string
  next?: string
  /** Есть ли после этого предложения ещё непереведённое. */
  hasNext?: boolean
  /** Есть ли предыдущее предложение в тексте. */
  hasPrevious?: boolean
  /** Есть ли следующее предложение в тексте. */
  hasNextSentence?: boolean
  /** Автосохранение черновика без закрытия формы. */
  onDraftChange: (translation: string) => void
  /** Переход к соседнему предложению. */
  onNavigate: (direction: -1 | 1) => void
  onSave: (translation: string, next: boolean) => void
  onClose: () => void
}

interface LookupState {
  query: string
  cards: Card[]
}

export function TranslationForm({
  sentence,
  translation,
  position,
  total,
  previous,
  next,
  hasNext = false,
  hasPrevious = false,
  hasNextSentence = false,
  onDraftChange,
  onNavigate,
  onSave,
  onClose,
}: TranslationFormProps) {
  const { data } = useStore()
  const { t } = useI18n()
  const [value, setValue] = useState(translation)
  const [menu, setMenu] = useState<{ x: number; y: number; text: string } | null>(
    null,
  )
  const [lookup, setLookup] = useState<LookupState | null>(null)
  const [cardTarget, setCardTarget] = useState<{ word: string } | null>(null)
  const [targetDeckId, setTargetDeckId] = useState('')
  const [cardForm, setCardForm] = useState<{ deckId: string; front: string } | null>(
    null,
  )
  const [cardError, setCardError] = useState<string | null>(null)
  const [createdCard, setCreatedCard] = useState<string | null>(null)
  const sentenceRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const draftRef = useRef(onDraftChange)
  const lastSavedRef = useRef(translation)
  const autosaveTimerRef = useRef<number | null>(null)
  const translationRef = useRef(translation)
  const sentenceKey = `${sentence.start}-${sentence.end}`
  const previousSentenceRef = useRef(sentenceKey)
  draftRef.current = onDraftChange
  translationRef.current = translation

  useEffect(() => {
    if (value === lastSavedRef.current) return
    autosaveTimerRef.current = window.setTimeout(() => {
      autosaveTimerRef.current = null
      lastSavedRef.current = value
      draftRef.current(value)
    }, 700)
    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current)
        autosaveTimerRef.current = null
      }
    }
  }, [value])

  // Модалка не пересоздаётся при переходе между предложениями: иначе
  // анимация и блокировка скролла перезапускаются и экран мигает.
  useLayoutEffect(() => {
    if (previousSentenceRef.current === sentenceKey) return
    previousSentenceRef.current = sentenceKey
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current)
      autosaveTimerRef.current = null
    }
    const nextValue = translationRef.current
    setValue(nextValue)
    lastSavedRef.current = nextValue
    setMenu(null)
    setLookup(null)
    setCardTarget(null)
    setCardForm(null)
    setCardError(null)
    setCreatedCard(null)
    window.requestAnimationFrame(() => textareaRef.current?.focus())
  }, [sentenceKey])

  const flushDraft = () => {
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current)
      autosaveTimerRef.current = null
    }
    if (value === lastSavedRef.current) return
    lastSavedRef.current = value
    draftRef.current(value)
  }

  const close = () => {
    flushDraft()
    onClose()
  }

  const searchCards = useMemo(
    () => cardsForTextSearch(data.cards, data.decks),
    [data.cards, data.decks],
  )
  const decksById = useMemo(
    () => new Map(data.decks.map((deck) => [deck.id, deck])),
    [data.decks],
  )
  const availableDecks = useMemo(
    () => data.decks.filter((deck) => !isProtectedDeck(deck)),
    [data.decks],
  )
  const preferredDecks = useMemo(
    () => availableDecks.filter((deck) => deck.kind !== 'kanji'),
    [availableDecks],
  )

  const focusTranslation = () => {
    window.requestAnimationFrame(() => textareaRef.current?.focus())
  }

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

  const handleContextMenu = (event: ReactMouseEvent) => {
    const container = sentenceRef.current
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
      y: Math.min(window.innerHeight - 100, Math.max(8, event.clientY)),
      text,
    })
  }

  const runLookup = () => {
    if (!menu) return
    const cards = cardsMatchingText(menu.text, searchCards)
    setLookup({ query: menu.text, cards })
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
    setCardTarget({ word: known ?? menu.text })
    setMenu(null)
  }

  const startCard = () => {
    if (!cardTarget || !targetDeckId) return
    setCardForm({ deckId: targetDeckId, front: cardTarget.word })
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

  return (
    <>
      <Modal
        title={t('texts.translationTitle')}
        className="translation-modal"
        onClose={close}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={close}>
              {t('common.close')}
            </button>
            <button
              type="button"
              className={`btn ${hasNext ? 'btn-ghost' : 'btn-primary'}`}
              onClick={() => onSave(value, false)}
            >
              {t('common.save')}
            </button>
            {hasNext && (
              <button
                type="button"
                className="btn btn-primary"
                aria-keyshortcuts="Enter"
                onClick={() => onSave(value, true)}
              >
                {t('texts.saveAndNext')}
              </button>
            )}
          </>
        }
      >
        <div
          className="translation-form"
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
              event.preventDefault()
              onSave(value, hasNext)
            }
          }}
        >
          <div className="translation-nav">
            <button
              type="button"
              className="btn btn-ghost btn-small"
              disabled={!hasPrevious}
              onClick={() => {
                flushDraft()
                onNavigate(-1)
              }}
            >
              <Icon name="chevron-left" size={14} />
              {t('texts.previousSentence')}
            </button>
            <span className="translation-nav-position">
              {position && total
                ? t('texts.translationPosition', { n: position, total })
                : null}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              disabled={!hasNextSentence}
              onClick={() => {
                flushDraft()
                onNavigate(1)
              }}
            >
              {t('texts.nextSentence')}
              <Icon name="chevron-right" size={14} />
            </button>
          </div>

        {(previous || next) && (
          <div className="translation-context">
            {previous && (
              <p
                className="translation-context-line"
                title={t('texts.previousSentence')}
              >
                <span aria-hidden="true">←</span>
                <span>{previous}</span>
              </p>
            )}
            {next && (
              <p
                className="translation-context-line"
                title={t('texts.nextSentence')}
              >
                <span aria-hidden="true">→</span>
                <span>{next}</span>
              </p>
            )}
          </div>
        )}

        <div className="translation-form-sentence">
          <div
            ref={sentenceRef}
            className="translation-form-jp"
            data-local-context-menu
            onContextMenu={handleContextMenu}
          >
            {sentence.text}
          </div>
          <button
            type="button"
            className="icon-btn translation-speak"
            onClick={() => void speakJa(sentence.text)}
            title={t('texts.speakSentence')}
            aria-label={t('texts.speakSentence')}
          >
            <Icon name="speaker" size={17} />
          </button>
        </div>

        <div className="translation-form-hints">
          <span className="translation-hint">
            <Icon name="search" size={13} />
            {t('texts.lookupHint')}
          </span>
          <span className="translation-hint">{t('texts.translationShortcut')}</span>
          <span className="translation-hint">{t('texts.autosaveHint')}</span>
        </div>

        <div className="field">
          <label htmlFor="translation-text">{t('texts.translationLabel')}</label>
          <textarea
            id="translation-text"
            ref={textareaRef}
            value={value}
            onChange={(event) => setValue(event.target.value)}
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
                onSave(value, hasNext)
              }
            }}
            placeholder={t('texts.translationPlaceholder')}
            rows={4}
            autoFocus
          />
        </div>

        {lookup && (
          <section className="translation-lookup">
            <div className="translation-lookup-head">
              <strong>
                {t('texts.lookupResults', { word: lookup.query })}
              </strong>
              <span className="badge badge-soft">{lookup.cards.length}</span>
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
              <span className="translation-card-word">{cardTarget.word}</span>
            </div>
            <div className="translation-card-create-row">
              <div className="field">
                <label htmlFor="translation-card-deck">
                  {t('texts.createCardDeck')}
                </label>
                <Select
                  id="translation-card-deck"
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

      {createPortal(
        menu && (
          <div
            ref={menuRef}
            className="context-menu translation-lookup-menu"
            style={{ left: menu.x, top: menu.y }}
          >
            <button type="button" className="context-menu-item" onClick={runLookup}>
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
    </Modal>

      {cardForm &&
        (() => {
          const deck = data.decks.find((item) => item.id === cardForm.deckId)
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
