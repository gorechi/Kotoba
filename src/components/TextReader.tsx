import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import type { Card, TextDocument, TextMark } from '../types'
import type { TextSentence } from '../lib/sentences'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { cardMeaning, deckTitle, isProtectedDeck } from '../lib/content'
import { splitSentences } from '../lib/sentences'
import { setSentenceTranslation } from '../lib/texts'
import { speakJa } from '../lib/tts'
import { splitWords, type TextWord } from '../lib/words'
import {
  buildTextMarks,
  cardsForTextSearch,
  cardsMatchingText,
  isAuxiliaryFragment,
  mergeTextMarks,
  sameMarks,
} from '../lib/text-marks'
import { CardForm } from './CardForm'
import { Icon } from './Icon'
import { KanjiCardForm } from './KanjiCardForm'
import { Modal } from './Modal'
import { Select } from './Select'
import { TranslationForm } from './TranslationForm'
import { TranslationWorkspace } from './TranslationWorkspace'

interface TextReaderProps {
  text: TextDocument
  onBack: () => void
}

interface SelectionState {
  text: string
  start: number
  end: number
  x: number
  y: number
}

interface PopoverState {
  text: string
  start: number
  end: number
  cardIds: string[]
  x: number
  y: number
}

function selectionOffsets(container: HTMLElement, range: Range) {
  const measure = document.createRange()
  measure.selectNodeContents(container)
  measure.setEnd(range.startContainer, range.startOffset)
  const start = measure.toString().length
  measure.setEnd(range.endContainer, range.endOffset)
  return { start, end: measure.toString().length }
}

export function TextReader({ text, onBack }: TextReaderProps) {
  const { data, update } = useStore()
  const { t, locale } = useI18n()
  const [mode, setMode] = useState<'text' | 'cards' | 'translation'>('text')
  const [popover, setPopover] = useState<PopoverState | null>(null)
  const [selection, setSelection] = useState<SelectionState | null>(null)
  const [cardTarget, setCardTarget] = useState<SelectionState | null>(null)
  const [targetDeckId, setTargetDeckId] = useState('')
  const [cardForm, setCardForm] = useState<{
    deckId: string
    front: string
    note?: string
  } | null>(null)
  const [manualRange, setManualRange] = useState<{ start: number; end: number } | null>(
    null,
  )
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const readerRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const selectionRef = useRef<HTMLButtonElement>(null)

  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale.intl, { dateStyle: 'medium' }),
    [locale.intl],
  )
  const cardsById = useMemo(
    () => new Map(data.cards.map((card) => [card.id, card])),
    [data.cards],
  )
  const searchCards = useMemo(
    () => cardsForTextSearch(data.cards, data.decks),
    [data.cards, data.decks],
  )
  const searchCardIds = useMemo(
    () => new Set(searchCards.map((card) => card.id)),
    [searchCards],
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

  const automaticMarks = useMemo(
    () => buildTextMarks(text.body, searchCards),
    [searchCards, text.body],
  )
  const manualMarks = useMemo(
    () =>
      (text.marks ?? [])
        .filter((mark) => mark.manual)
        .map((mark) => ({
          ...mark,
          cardIds: mark.cardIds.filter((id) => searchCardIds.has(id)),
        }))
        .filter((mark) => mark.cardIds.length > 0),
    [searchCardIds, text.marks],
  )
  const marks = useMemo(
    () => mergeTextMarks(automaticMarks, manualMarks),
    [automaticMarks, manualMarks],
  )
  const sentences = useMemo(() => splitSentences(text.body), [text.body])
  const showMarks = data.settings?.textUnderlines !== false
  const translationsByKey = useMemo(
    () =>
      new Map(
        text.translations.map((item) => [`${item.start}-${item.end}`, item.text]),
      ),
    [text.translations],
  )
  const translationFor = (sentence: TextSentence) =>
    translationsByKey.get(`${sentence.start}-${sentence.end}`) ?? ''
  const nextUntranslatedAfter = (index: number) =>
    sentences.findIndex(
      (sentence, position) => position > index && !translationFor(sentence),
    )
  const cardMode = mode === 'cards'

  useEffect(() => {
    if (sameMarks(text.marks ?? [], marks)) return
    update((current) => ({
      ...current,
      texts: current.texts.map((item) =>
        item.id === text.id ? { ...item, marks } : item,
      ),
    }))
  }, [marks, text.id, text.marks, update])

  useEffect(() => {
    if (!popover) return
    const close = (event: Event) => {
      if (popoverRef.current?.contains(event.target as Node)) return
      setPopover(null)
    }
    const onScroll = () => setPopover(null)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPopover(null)
    }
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
  }, [popover])

  useEffect(() => {
    if (!selection) return
    const onDown = (event: PointerEvent) => {
      if (selectionRef.current?.contains(event.target as Node)) return
      setSelection(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelection(null)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [selection])

  useEffect(() => {
    const close = () => {
      setPopover(null)
      setSelection(null)
    }
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [])

  const handleSelection = () => {
    const container = readerRef.current
    const selected = window.getSelection()
    if (!container || !selected || selected.isCollapsed || selected.rangeCount === 0) {
      setSelection(null)
      return
    }
    const range = selected.getRangeAt(0)
    if (!container.contains(range.commonAncestorContainer)) {
      setSelection(null)
      return
    }
    const offsets = selectionOffsets(container, range)
    const raw = text.body.slice(offsets.start, offsets.end)
    const start = offsets.start + raw.length - raw.trimStart().length
    const end = offsets.end - (raw.length - raw.trimEnd().length)
    const selectedText = text.body.slice(start, end)
    if (!selectedText) {
      setSelection(null)
      return
    }
    const rect = range.getBoundingClientRect()
    if (!rect.width && !rect.height) {
      setSelection(null)
      return
    }
    setSelection({
      text: selectedText,
      start,
      end,
      x: Math.min(window.innerWidth - 100, Math.max(100, rect.left + rect.width / 2)),
      y: rect.bottom + 8,
    })
  }

  const openDeckPicker = () => {
    if (!selection) return
    if (availableDecks.length === 0) {
      setError(t('texts.noCardDecks'))
      setSelection(null)
      return
    }
    const suggested = cardsMatchingText(selection.text, searchCards)[0]?.front
    setError(null)
    setTargetDeckId((preferredDecks[0] ?? availableDecks[0]).id)
    setCardTarget({ ...selection, text: suggested ?? selection.text })
    setSelection(null)
  }

  const sentenceAt = (position: number) =>
    sentences.find((sentence) => sentence.start <= position && position < sentence.end)

  const startCard = () => {
    if (!cardTarget || !targetDeckId) return
    setManualRange({ start: cardTarget.start, end: cardTarget.end })
    setCardForm({
      deckId: targetDeckId,
      front: cardTarget.text,
      note: sentenceAt(cardTarget.start)?.text,
    })
    setCardTarget(null)
    window.getSelection()?.removeAllRanges()
  }

  const startCardFromPopover = () => {
    if (!popover) return
    if (availableDecks.length === 0) {
      setError(t('texts.noCardDecks'))
      setPopover(null)
      return
    }
    const known = popover.cardIds
      .map((id) => cardsById.get(id)?.front)
      .find((front): front is string => Boolean(front))
    setError(null)
    setTargetDeckId((preferredDecks[0] ?? availableDecks[0]).id)
    setCardTarget({
      ...popover,
      text: known ?? popover.text,
    })
    setPopover(null)
  }

  const closeCardForm = () => {
    setCardForm(null)
    setManualRange(null)
    window.getSelection()?.removeAllRanges()
  }

  const handleCardSaved = (card: Card) => {
    const range = manualRange
    if (!range) return
    update((current) => ({
      ...current,
      texts: current.texts.map((item) => {
        if (item.id !== text.id) return item
        const manual = item.marks.filter(
          (mark) => mark.manual && (mark.end <= range.start || range.end <= mark.start),
        )
        return {
          ...item,
          marks: [
            ...manual,
            { start: range.start, end: range.end, cardIds: [card.id], manual: true },
          ],
        }
      }),
    }))
    setManualRange(null)
  }

  const openPopover = (event: ReactMouseEvent, mark: TextMark) => {
    const cardIds = mark.cardIds.filter((id) => cardsById.has(id))
    if (!cardIds.length) return
    setPopover({
      text: text.body.slice(mark.start, mark.end),
      start: mark.start,
      end: mark.end,
      cardIds,
      x: Math.min(window.innerWidth - 300, Math.max(12, event.clientX)),
      y: Math.max(12, Math.min(window.innerHeight - 320, event.clientY + 12)),
    })
  }

  const openWordPopover = (event: ReactMouseEvent, word: TextWord) => {
    const value = text.body.slice(word.start, word.end)
    const cards = isAuxiliaryFragment(text.body, word.start, value)
      ? searchCards.filter((card) => card.front.trim() === value)
      : cardsMatchingText(value, searchCards)
    const cardIds = cards.map((card) => card.id)
    setPopover({
      text: value,
      start: word.start,
      end: word.end,
      cardIds,
      x: Math.min(window.innerWidth - 300, Math.max(12, event.clientX)),
      y: Math.max(12, Math.min(window.innerHeight - 320, event.clientY + 12)),
    })
    setSelection(null)
  }

  const handleReaderClick = (event: ReactMouseEvent<HTMLElement>) => {
    if (!cardMode) return
    const target = (event.target as HTMLElement).closest<HTMLElement>('.text-word')
    if (!target) return
    const selected = window.getSelection()
    if (selected && !selected.isCollapsed) return
    const start = Number(target.dataset.start)
    const end = Number(target.dataset.end)
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return
    openWordPopover(event, {
      text: text.body.slice(start, end),
      start,
      end,
      wordLike: true,
    })
  }

  const renderPlain = (): ReactNode => text.body

  const renderWords = (start: number, end: number): ReactNode[] =>
    splitWords(text.body.slice(start, end)).map((word) => {
      const wordStart = start + word.start
      const wordEnd = start + word.end
      if (!word.wordLike) {
        return <span key={`gap-${wordStart}`}>{word.text}</span>
      }
      return (
        <span
          key={`word-${wordStart}`}
          className="text-word"
          data-start={wordStart}
          data-end={wordEnd}
          role="button"
          tabIndex={-1}
        >
          {word.text}
        </span>
      )
    })

  const renderMarked = (): ReactNode => {
    const parts: ReactNode[] = []
    let cursor = 0
    for (const mark of marks) {
      if (mark.start > cursor) {
        parts.push(...renderWords(cursor, mark.start))
      }
      const fragment = text.body.slice(mark.start, mark.end)
      const hasCards = mark.cardIds.some((id) => cardsById.has(id))
      if (hasCards) {
        parts.push(
          <button
            key={`mark-${mark.start}`}
            type="button"
            className="text-mark"
            title={t('texts.showCard')}
            onClick={(event) => openPopover(event, mark)}
          >
            {fragment}
          </button>,
        )
      } else {
        parts.push(...renderWords(mark.start, mark.end))
      }
      cursor = mark.end
    }
    if (cursor < text.body.length) {
      parts.push(...renderWords(cursor, text.body.length))
    }
    return parts
  }

  const renderTranslations = (): ReactNode => (
    <TranslationWorkspace
      sentences={sentences}
      translationFor={translationFor}
      onDraftChange={(sentence, value) => {
        update((current) =>
          setSentenceTranslation(
            current,
            text.id,
            sentence.start,
            sentence.end,
            value,
          ),
        )
      }}
      onOpen={(index) => {
        setEditingIndex(index)
        setPopover(null)
        setSelection(null)
      }}
    />
  )

  const popoverCards = popover
    ? popover.cardIds
        .map((id) => cardsById.get(id))
        .filter((card): card is Card => Boolean(card))
    : []

  return (
    <div className="page texts-page text-reader-page">
      <button className="back-btn" onClick={onBack}>
        <Icon name="chevron-left" size={16} />
        {t('texts.back')}
      </button>

      <header className="page-head">
        <div>
          <div className="eyebrow">{t('texts.eyebrow')}</div>
          <h1>{text.title}</h1>
          <p className="page-sub">
            {t('texts.createdAt', { date: dateFormat.format(text.createdAt) })}
          </p>
        </div>
        <div className="page-head-actions">
          <div className="segmented text-reader-modes">
            <button
              type="button"
              className={mode === 'text' ? 'active' : ''}
              aria-pressed={mode === 'text'}
              onClick={() => {
                setMode('text')
                setPopover(null)
                setSelection(null)
              }}
            >
              <Icon name="text" size={15} />
              {t('texts.readMode')}
            </button>
            <button
              type="button"
              className={mode === 'cards' ? 'active' : ''}
              aria-pressed={mode === 'cards'}
              onClick={() => {
                setMode('cards')
                setPopover(null)
                setSelection(null)
              }}
            >
              <Icon name="layers" size={15} />
              {t('texts.cardsMode')}
            </button>
            <button
              type="button"
              className={mode === 'translation' ? 'active' : ''}
              aria-pressed={mode === 'translation'}
              onClick={() => {
                setMode('translation')
                setPopover(null)
                setSelection(null)
              }}
            >
              <Icon name="book" size={15} />
              {t('texts.translationMode')}
            </button>
          </div>
        </div>
      </header>

      {error && <p className="form-error">{error}</p>}

      {mode === 'translation' ? (
        renderTranslations()
      ) : (
        <div className="text-reader-shell">
          {cardMode && (
            <button
              type="button"
              className={`text-marks-icon${showMarks ? ' is-on' : ''}`}
              aria-pressed={showMarks}
              aria-label={t('texts.underlines')}
              title={t('texts.toggleUnderlines')}
              onClick={() =>
                update((current) => ({
                  ...current,
                  settings: {
                    ...current.settings,
                    textUnderlines: !showMarks,
                  },
                }))
              }
            >
              <Icon name="eye" size={16} />
            </button>
          )}
          <article
            className={`text-reader${cardMode ? ' is-cards' : ''}${
              cardMode && !showMarks ? ' hide-marks' : ''
            }`}
            ref={readerRef}
            onMouseUp={handleSelection}
            onKeyUp={handleSelection}
            onClick={handleReaderClick}
          >
            {cardMode ? renderMarked() : renderPlain()}
          </article>
        </div>
      )}

      {createPortal(
        <>
          {selection && (
            <button
              ref={selectionRef}
              type="button"
              className="text-selection-action"
              style={{ left: selection.x, top: selection.y }}
              onClick={openDeckPicker}
            >
              <Icon name="plus" size={15} />
              {t('texts.createCard')}
            </button>
          )}

          {popover && (
            <div
              ref={popoverRef}
              className="text-popover"
              style={
                {
                  left: popover.x,
                  top: popover.y,
                } as CSSProperties
              }
              role="dialog"
              aria-label={t('texts.cardPopoverAria')}
            >
              <div className="text-popover-word">
                <strong>{popover.text}</strong>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => void speakJa(popover.text)}
                  title={t('texts.speakWord')}
                  aria-label={t('texts.speakWord')}
                >
                  <Icon name="speaker" size={15} />
                </button>
              </div>

              {popoverCards.length > 0 ? (
                <div className="text-popover-list">
                  {popoverCards.map((card) => {
                    const deck = decksById.get(card.deckId)
                    return (
                      <div className="text-popover-item" key={card.id}>
                        <div className="text-popover-head">
                          <strong>{card.front}</strong>
                          {card.reading && <span>{card.reading}</span>}
                        </div>
                        <p>{cardMeaning(card, t) || t('browser.noValue')}</p>
                        <span className="text-popover-deck">
                          {deck ? deckTitle(deck, t) : t('trash.unknownDeck')}
                        </span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="empty-note">{t('texts.noCardForWord')}</p>
              )}

              <div className="text-popover-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  onClick={startCardFromPopover}
                >
                  <Icon name="plus" size={14} />
                  {t('texts.createCard')}
                </button>
              </div>
            </div>
          )}
        </>,
        document.body,
      )}

      {cardTarget && (
        <Modal
          title={t('texts.createCardTitle')}
          subtitle={t('texts.createCardText', { word: cardTarget.text })}
          onClose={() => setCardTarget(null)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setCardTarget(null)}>
                {t('common.cancel')}
              </button>
              <button
                className="btn btn-primary"
                onClick={startCard}
                disabled={!targetDeckId}
              >
                {t('texts.createCardContinue')}
              </button>
            </>
          }
        >
          <div className="field">
            <label htmlFor="text-card-deck">{t('texts.createCardDeck')}</label>
            <Select
              id="text-card-deck"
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
        </Modal>
      )}

      {cardForm &&
        (() => {
          const deck = data.decks.find((item) => item.id === cardForm.deckId)
          if (!deck) return null
          return deck.kind === 'kanji' ? (
            <KanjiCardForm
              deckId={cardForm.deckId}
              initialFront={cardForm.front}
              initialNote={cardForm.note}
              onSaved={handleCardSaved}
              onClose={closeCardForm}
            />
          ) : (
            <CardForm
              deckId={cardForm.deckId}
              initialFront={cardForm.front}
              initialNote={cardForm.note}
              onSaved={handleCardSaved}
              onClose={closeCardForm}
            />
          )
        })()}

      {editingIndex !== null &&
        (() => {
          const sentence = sentences[editingIndex]
          if (!sentence) return null
          return (
            <TranslationForm
              sentence={sentence}
              translation={translationFor(sentence)}
              position={editingIndex + 1}
              total={sentences.length}
              previous={sentences[editingIndex - 1]?.text}
              next={sentences[editingIndex + 1]?.text}
              hasNext={nextUntranslatedAfter(editingIndex) !== -1}
              hasPrevious={editingIndex > 0}
              hasNextSentence={editingIndex < sentences.length - 1}
              onDraftChange={(value) => {
                update((current) =>
                  setSentenceTranslation(
                    current,
                    text.id,
                    sentence.start,
                    sentence.end,
                    value,
                  ),
                )
              }}
              onNavigate={(direction) => {
                const nextIndex = editingIndex + direction
                if (nextIndex < 0 || nextIndex >= sentences.length) return
                setEditingIndex(nextIndex)
              }}
              onSave={(value, goNext) => {
                update((current) =>
                  setSentenceTranslation(
                    current,
                    text.id,
                    sentence.start,
                    sentence.end,
                    value,
                  ),
                )
                if (!goNext) {
                  setEditingIndex(null)
                  return
                }
                const nextIndex = nextUntranslatedAfter(editingIndex)
                setEditingIndex(nextIndex === -1 ? null : nextIndex)
              }}
              onClose={() => setEditingIndex(null)}
            />
          )
        })()}
    </div>
  )
}
