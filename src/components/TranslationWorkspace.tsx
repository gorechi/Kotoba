import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import { createPortal } from 'react-dom'
import type {
  Card,
  CardOrigin,
  CardReading,
  CardTemplate,
  Deck,
  TextGloss,
} from '../types'
import type { TextSentence } from '../lib/sentences'
import { useI18n } from '../lib/i18n-react'
import { writeClipboardText } from '../lib/clipboard'
import { cardMeaning, deckTitle } from '../lib/content'
import { analyzeWordHint, type TextToken } from '../lib/analysis'
import { cardsMatchingText } from '../lib/text-marks'
import { findGlossEntry, type GlossContext } from '../lib/glosses'
import { findPhraseCardDuplicates } from '../lib/phrase-card'
import {
  deckGroupsForCard,
  findTextCardDuplicates,
  proposalFromHint,
} from '../lib/text-card'
import { CardForm } from './CardForm'
import { GlossEditor } from './GlossEditor'
import { GlossText } from './GlossText'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { Select } from './Select'
import { SpeakButton } from './SpeakButton'
import { WordHint } from './WordHint'

interface TranslationWorkspaceProps {
  sentences: TextSentence[]
  translationFor: (sentence: TextSentence) => string
  onDraftChange: (sentence: TextSentence, value: string) => void
  searchCards: Card[]
  availableDecks: Deck[]
  decksById: Map<string, Deck>
  glosses: TextGloss[]
  showGlosses: boolean
  tokens?: TextToken[]
  furigana?: boolean
  transcription?: 'romaji' | 'cyrillic'
  textId?: string
  textTitle?: string
  textSource?: string
  onToggleGlosses: () => void
  onSetGloss: (
    term: string,
    gloss: string | null,
    context?: GlossContext,
  ) => void
  onCardMarked?: (card: Card, start: number, end: number) => void
}

interface TranslationRowProps {
  sentence: TextSentence
  translation: string
  index: number
  onDraftChange: (value: string) => void
  onNext: () => void
  searchCards: Card[]
  availableDecks: Deck[]
  decksById: Map<string, Deck>
  glosses: TextGloss[]
  showGlosses: boolean
  tokens?: TextToken[]
  furigana: boolean
  transcription: 'romaji' | 'cyrillic'
  textId?: string
  textTitle?: string
  textSource?: string
  onSetGloss: (
    term: string,
    gloss: string | null,
    context?: GlossContext,
  ) => void
  onCardMarked?: (card: Card, start: number, end: number) => void
}

interface LookupState {
  query: string
  cards: Card[]
}

interface MenuState {
  x: number
  y: number
  text: string
  /** Смещения выделенного текста внутри предложения. */
  start?: number
  end?: number
  /** Меню открыто с клавиатуры: первому пункту нужен фокус. */
  keyboard?: boolean
  /** Меню открыто по правому клику на подсвеченную пометку. */
  gloss?: boolean
}

interface WordHintState {
  surface: string
  start: number
  end: number
}

function selectionOffsets(container: HTMLElement, range: Range) {
  const measure = document.createRange()
  measure.selectNodeContents(container)
  measure.setEnd(range.startContainer, range.startOffset)
  const start = measure.toString().length
  measure.setEnd(range.endContainer, range.endOffset)
  return { start, end: measure.toString().length }
}

function TranslationRow({
  sentence,
  translation,
  index,
  onDraftChange,
  onNext,
  searchCards,
  availableDecks,
  decksById,
  glosses,
  showGlosses,
  tokens,
  furigana,
  transcription,
  textId,
  textTitle,
  textSource,
  onSetGloss,
  onCardMarked,
}: TranslationRowProps) {
  const { t } = useI18n()
  const [value, setValue] = useState(translation)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [lookup, setLookup] = useState<LookupState | null>(null)
  const [wordHint, setWordHint] = useState<WordHintState | null>(null)
  const [cardTarget, setCardTarget] = useState<{
    surface: string
    front: string
    template: CardTemplate
    kanaForm?: string
    reading?: string
    readings?: CardReading[]
    note?: string
    meaning?: string
    origin?: CardOrigin
  } | null>(null)
  const [targetDeckId, setTargetDeckId] = useState('')
  const [cardForm, setCardForm] = useState<{
    deckId: string
    front: string
    template: CardTemplate
    kanaForm?: string
    reading?: string
    readings?: CardReading[]
    note?: string
    meaning?: string
    origin?: CardOrigin
  } | null>(null)
  const [cardError, setCardError] = useState<string | null>(null)
  const [createdCard, setCreatedCard] = useState<string | null>(null)
  const [glossEditor, setGlossEditor] = useState<{
    term: string
    value: string
    start?: number
    end?: number
  } | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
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
    if (!wordHint) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setWordHint(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [wordHint])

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

  useEffect(() => {
    if (!menu?.keyboard) return
    menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
  }, [menu])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isContextKey =
        event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')
      if (!isContextKey) return
      const container = textRef.current
      const selected = window.getSelection()
      if (
        !container ||
        !selected ||
        selected.isCollapsed ||
        selected.rangeCount === 0
      ) {
        return
      }
      const range = selected.getRangeAt(0)
      if (!container.contains(range.commonAncestorContainer)) return
      const offsets = selectionOffsets(container, range)
      const raw = sentence.text.slice(offsets.start, offsets.end)
      const start = offsets.start + raw.length - raw.trimStart().length
      const end = offsets.end - (raw.length - raw.trimEnd().length)
      const text = sentence.text.slice(start, end)
      if (!text) return
      event.preventDefault()
      const rect =
        typeof range.getBoundingClientRect === 'function'
          ? range.getBoundingClientRect()
          : null
      setMenu({
        x: rect
          ? Math.min(window.innerWidth - 240, Math.max(8, rect.left))
          : 8,
        y: rect
          ? Math.min(window.innerHeight - 210, Math.max(8, rect.bottom + 4))
          : 8,
        text,
        start,
        end,
        keyboard: true,
      })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [sentence.text])

  const flush = () => {
    if (valueRef.current === lastSavedRef.current) return
    lastSavedRef.current = valueRef.current
    draftRef.current(valueRef.current)
  }

  const focusTranslation = () => {
    window.requestAnimationFrame(() => textareaRef.current?.focus())
  }

  const handleContextMenu = (event: ReactMouseEvent) => {
    const gloss = (event.target as HTMLElement).closest<HTMLElement>('.text-gloss')
    const glossTerm = gloss?.dataset.glossTerm
    if (glossTerm) {
      event.preventDefault()
      event.stopPropagation()
      setMenu({
        x: Math.min(window.innerWidth - 240, Math.max(8, event.clientX)),
        y: Math.min(window.innerHeight - 140, Math.max(8, event.clientY)),
        text: glossTerm,
        gloss: true,
      })
      return
    }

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
    const offsets = selectionOffsets(container, range)
    const raw = sentence.text.slice(offsets.start, offsets.end)
    const start = offsets.start + raw.length - raw.trimStart().length
    const end = offsets.end - (raw.length - raw.trimEnd().length)
    const text = sentence.text.slice(start, end)
    if (!text) {
      setMenu(null)
      return
    }
    event.preventDefault()
    event.stopPropagation()
    setMenu({
      x: Math.min(window.innerWidth - 240, Math.max(8, event.clientX)),
      y: Math.min(window.innerHeight - 210, Math.max(8, event.clientY)),
      text,
      start,
      end,
    })
  }

  const copySelection = async () => {
    if (!menu) return
    await writeClipboardText(menu.text)
    setMenu(null)
  }

  const openGlossEditor = () => {
    if (!menu || !showGlosses) return
    const context =
      tokens && menu.start !== undefined && menu.end !== undefined
        ? {
            tokens,
            start: sentence.start + menu.start,
            end: sentence.start + menu.end,
          }
        : undefined
    const existing =
      findGlossEntry(glosses, menu.text, context)?.gloss ?? ''
    setGlossEditor({
      term: menu.text,
      value: existing,
      start: context?.start,
      end: context?.end,
    })
    setMenu(null)
  }

  const removeGloss = (term: string) => {
    onSetGloss(term, null)
    setMenu(null)
  }

  const runLookup = () => {
    if (!menu) return
    setLookup({
      query: menu.text,
      cards: cardsMatchingText(menu.text, searchCards),
    })
    setWordHint(null)
    setCreatedCard(null)
    setMenu(null)
  }

  const runWordHint = () => {
    if (!menu || menu.start === undefined || menu.end === undefined) return
    setWordHint({
      surface: menu.text,
      start: menu.start,
      end: menu.end,
    })
    setMenu(null)
  }

  const openCardPicker = async () => {
    if (!menu || menu.start === undefined || menu.end === undefined) return
    const start = menu.start
    const end = menu.end
    const selectedText = menu.text
    setMenu(null)
    setCardError(null)
    setCreatedCard(null)
    setWordHint(null)
    let hint
    try {
      hint = await analyzeWordHint(sentence.text, start, end, { transcription })
    } catch {
      hint = { status: 'unknown' as const, surface: selectedText }
    }
    const proposal = proposalFromHint(hint)
    const duplicates = findTextCardDuplicates(searchCards, proposal)
    if (duplicates.length > 0) {
      setLookup({ query: proposal.front, cards: duplicates })
      return
    }
    const groups = deckGroupsForCard(proposal.template, availableDecks)
    if (groups.length === 0) {
      setCardError(t('texts.noSuitableDecks'))
      return
    }
    setTargetDeckId('')
    setCardTarget({
      surface: proposal.surface,
      front: proposal.front,
      template: proposal.template,
      kanaForm: proposal.kanaForm,
      reading: proposal.reading,
      readings: proposal.readings,
    })
  }

  const openPhrasePicker = () => {
    if (!menu) return
    const duplicates = findPhraseCardDuplicates(searchCards, menu.text)
    if (duplicates.length > 0) {
      setCardError(null)
      setCreatedCard(null)
      setWordHint(null)
      setLookup({ query: duplicates[0].front, cards: duplicates })
      setMenu(null)
      return
    }
    const groups = deckGroupsForCard('phrase', availableDecks)
    if (groups.length === 0) {
      setCardError(t('texts.noSuitableDecks'))
      setMenu(null)
      return
    }
    const sentenceTranslation = translation.trim()
    const fullSentence = menu.text.trim() === sentence.text.trim()
    const meaning =
      fullSentence && sentenceTranslation ? sentenceTranslation : undefined
    const start = sentence.start + (menu.start ?? 0)
    const end = sentence.start + (menu.end ?? menu.text.length)
    const origin: CardOrigin | undefined =
      textId && textTitle
        ? {
            textId,
            textTitle,
            ...(textSource ? { textSource } : {}),
            quote: menu.text,
            start,
            end,
            sentence: sentence.text,
            sentenceStart: sentence.start,
            sentenceEnd: sentence.end,
          }
        : undefined
    setCardError(null)
    setCreatedCard(null)
    setWordHint(null)
    setTargetDeckId('')
    setCardTarget({
      surface: menu.text,
      front: menu.text,
      template: 'phrase',
      note: sentence.text,
      meaning,
      origin,
    })
    setMenu(null)
  }

  const startCard = () => {
    if (!cardTarget || !targetDeckId) return
    setCardForm({
      deckId: targetDeckId,
      front: cardTarget.front,
      template: cardTarget.template,
      kanaForm: cardTarget.kanaForm,
      reading: cardTarget.reading,
      readings: cardTarget.readings,
      note: cardTarget.note,
      meaning: cardTarget.meaning,
      origin: cardTarget.origin,
    })
    setCardTarget(null)
  }

  const handleCardSaved = (card: Card) => {
    const origin = cardForm?.origin
    setCardForm(null)
    setCreatedCard(card.front)
    setLookup({ query: card.front, cards: [card] })
    if (origin) onCardMarked?.(card, origin.start, origin.end)
    focusTranslation()
  }

  const closeCardForm = () => {
    setCardForm(null)
    focusTranslation()
  }

  const hasTools = Boolean(lookup || wordHint || createdCard || cardTarget || cardError)
  const cardDeckGroups = cardTarget
    ? deckGroupsForCard(cardTarget.template, availableDecks)
    : []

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
            <GlossText
              text={sentence.text}
              glosses={showGlosses ? glosses : []}
              tokens={tokens}
              offset={sentence.start}
              furigana={furigana}
            />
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

            {wordHint && (
              <section className="translation-lookup translation-word-hint">
                <div className="translation-lookup-head">
                  <strong>
                    {t('wordHint.title')}
                    {wordHint.surface && (
                      <span className="word-hint-head-surface">
                        {' '}
                        · {wordHint.surface}
                      </span>
                    )}
                  </strong>
                  <button
                    type="button"
                    className="icon-btn translation-lookup-close"
                    onClick={() => setWordHint(null)}
                    aria-label={t('common.close')}
                    title={t('common.close')}
                  >
                    <Icon name="x" size={14} />
                  </button>
                </div>
                <WordHint
                  sentence={sentence.text}
                  start={wordHint.start}
                  end={wordHint.end}
                  transcription={transcription}
                  showTitle={false}
                />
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
                      <option value="" disabled>
                        {t('cardForm.deckPlaceholder')}
                      </option>
                      {cardDeckGroups.map((group) => (
                        <optgroup key={group.id} label={t(group.labelKey)}>
                          {group.decks.map((deck) => (
                            <option key={deck.id} value={deck.id}>
                              {deckTitle(deck, t)}
                            </option>
                          ))}
                        </optgroup>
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
            {menu.gloss ? (
              <>
                <button
                  type="button"
                  className="context-menu-item"
                  onClick={openGlossEditor}
                >
                  <span>{t('texts.glossEdit')}</span>
                  <Icon name="pencil" size={14} />
                </button>
                <div className="context-menu-separator" role="separator" />
                <button
                  type="button"
                  className="context-menu-item"
                  onClick={() => removeGloss(menu.text)}
                >
                  <span>{t('texts.glossRemove')}</span>
                  <Icon name="trash" size={14} />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="context-menu-item"
                  onClick={() => void copySelection()}
                >
                  <span>{t('contextMenu.copy')}</span>
                  <kbd>Ctrl+C</kbd>
                </button>
                <div className="context-menu-separator" role="separator" />
                {showGlosses && (
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={openGlossEditor}
                  >
                    <span>{t('texts.glossAction')}</span>
                    <Icon name="bookmark" size={14} />
                  </button>
                )}
                <button
                  type="button"
                  className="context-menu-item"
                  onClick={runWordHint}
                >
                  <span>{t('texts.parseWord')}</span>
                  <Icon name="book" size={14} />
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
                  onClick={() => void openCardPicker()}
                >
                  <span>{t('texts.createCard')}</span>
                  <Icon name="plus" size={14} />
                </button>
                <button
                  type="button"
                  className="context-menu-item"
                  onClick={openPhrasePicker}
                >
                  <span>{t('texts.createPhrase')}</span>
                  <Icon name="plus" size={14} />
                </button>
              </>
            )}
          </div>
        ),
        document.body,
      )}

      {glossEditor && (
        <GlossEditor
          term={glossEditor.term}
          initialValue={glossEditor.value}
          canRemove={Boolean(
            findGlossEntry(
              glosses,
              glossEditor.term,
              tokens &&
                glossEditor.start !== undefined &&
                glossEditor.end !== undefined
                ? {
                    tokens,
                    start: glossEditor.start,
                    end: glossEditor.end,
                  }
                : undefined,
            ),
          )}
          onSave={(value) => {
            const context =
              tokens &&
              glossEditor.start !== undefined &&
              glossEditor.end !== undefined
                ? {
                    tokens,
                    start: glossEditor.start,
                    end: glossEditor.end,
                  }
                : undefined
            if (context) onSetGloss(glossEditor.term, value, context)
            else onSetGloss(glossEditor.term, value)
            setGlossEditor(null)
          }}
          onRemove={() => {
            const context =
              tokens &&
              glossEditor.start !== undefined &&
              glossEditor.end !== undefined
                ? {
                    tokens,
                    start: glossEditor.start,
                    end: glossEditor.end,
                  }
                : undefined
            if (context) onSetGloss(glossEditor.term, null, context)
            else onSetGloss(glossEditor.term, null)
            setGlossEditor(null)
          }}
          onClose={() => setGlossEditor(null)}
        />
      )}

      {cardForm && (
        <CardForm
          deckId={cardForm.deckId}
          initialFront={cardForm.front}
          initialNote={cardForm.note}
          initialMeaning={cardForm.meaning}
          initialOrigin={cardForm.origin}
          initialKanaForm={cardForm.kanaForm}
          initialReading={cardForm.reading}
          initialReadings={cardForm.readings}
          initialTemplate={cardForm.template}
          onSaved={handleCardSaved}
          onClose={closeCardForm}
        />
      )}
    </>
  )
}

export function TranslationWorkspace({
  sentences,
  translationFor,
  onDraftChange,
  searchCards,
  availableDecks,
  decksById,
  glosses,
  showGlosses,
  tokens,
  furigana = false,
  transcription = 'romaji',
  textId,
  textTitle,
  textSource,
  onToggleGlosses,
  onSetGloss,
  onCardMarked,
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
              decksById={decksById}
              glosses={glosses}
              showGlosses={showGlosses}
              tokens={tokens}
              furigana={furigana}
              transcription={transcription}
              textId={textId}
              textTitle={textTitle}
              textSource={textSource}
              onSetGloss={onSetGloss}
              onCardMarked={onCardMarked}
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
