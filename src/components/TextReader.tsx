import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import type {
  Card,
  CardOrigin,
  CardReading,
  CardTemplate,
  TextDocument,
  TextMark,
} from '../types'
import type { TextSentence } from '../lib/sentences'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { writeClipboardText } from '../lib/clipboard'
import { cardMeaning, deckTitle, isProtectedDeck } from '../lib/content'
import { splitSentences } from '../lib/sentences'
import { setSentenceTranslation } from '../lib/texts'
import {
  findGlossEntry,
  setTextGloss,
  type GlossContext,
} from '../lib/glosses'
import { classifyCardText } from '../lib/card-text'
import { findPhraseCardDuplicates } from '../lib/phrase-card'
import {
  furiganaReadingForToken,
  furiganaVisible,
} from '../lib/furigana'
import { speakJa } from '../lib/tts'
import { analyzeWordHint, type WordHint as WordHintData } from '../lib/analysis'
import type { TextToken } from '../lib/analysis/text-tokens'
import {
  deckGroupsForCard,
  findTextCardDuplicates,
  proposalFromHint,
  type TextCardProposal,
} from '../lib/text-card'
import {
  buildTextMarks,
  cardsForTextSearch,
  cardsMatchingText,
  isAuxiliaryFragment,
  mergeTextMarks,
  sameMarks,
} from '../lib/text-marks'
import { CardForm } from './CardForm'
import { CardPreview } from './CardPreview'
import { FuriganaText, renderTokenizedText } from './FuriganaText'
import { GlossEditor } from './GlossEditor'
import { GlossText } from './GlossText'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { Select } from './Select'
import { TranslationWorkspace } from './TranslationWorkspace'
import { usePosDictionaryReady } from './usePosDictionaryReady'
import { useTextTokens } from './useTextTokens'
import { WordHint } from './WordHint'

interface TextReaderProps {
  text: TextDocument
  onBack: () => void
}

interface TextSelection {
  text: string
  start: number
  end: number
}

interface SelectionMenuState extends TextSelection {
  x: number
  y: number
}

interface GlossMenuState {
  term: string
  x: number
  y: number
}

interface CardTarget {
  start: number
  end: number
  surface: string
  front: string
  template: CardTemplate
  kanaForm?: string
  reading?: string
  readings?: CardReading[]
  note?: string
  meaning?: string
  origin?: CardOrigin
}

interface PopoverState {
  text: string
  start: number
  end: number
  cardIds: string[]
  x: number
  y: number
  fromMark?: boolean
  hint?: WordHintData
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
  const [furiganaOpen, setFuriganaOpen] = useState(false)
  const [popover, setPopover] = useState<PopoverState | null>(null)
  const [selectionMenu, setSelectionMenu] = useState<SelectionMenuState | null>(null)
  const [glossMenu, setGlossMenu] = useState<GlossMenuState | null>(null)
  const [glossEditor, setGlossEditor] = useState<{
    term: string
    value: string
    start?: number
    end?: number
  } | null>(null)
  const [cardTarget, setCardTarget] = useState<CardTarget | null>(null)
  const [targetDeckId, setTargetDeckId] = useState('')
  const [previewCard, setPreviewCard] = useState<Card | null>(null)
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
  const [manualRange, setManualRange] = useState<{ start: number; end: number } | null>(
    null,
  )
  const [activeWordStart, setActiveWordStart] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const readerRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const selectionMenuRef = useRef<HTMLDivElement>(null)
  const glossMenuRef = useRef<HTMLDivElement>(null)

  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale.intl, { dateStyle: 'medium' }),
    [locale.intl],
  )
  const sourceHref =
    text.source && /^https?:\/\//i.test(text.source) ? text.source : undefined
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
  const cardDeckGroups = useMemo(
    () =>
      cardTarget
        ? deckGroupsForCard(cardTarget.template, availableDecks)
        : [],
    [availableDecks, cardTarget],
  )

  const tokens = useTextTokens(text.body)
  const dictionaryReady = usePosDictionaryReady()
  const automaticMarks = useMemo(
    () => buildTextMarks(text.body, searchCards, tokens),
    [dictionaryReady, searchCards, text.body, tokens],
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
  const firstWordStart = useMemo(
    () => tokens.find((token) => token.kind === 'word')?.start ?? null,
    [tokens],
  )
  const currentWordStart = tokens.some(
    (token) => token.kind === 'word' && token.start === activeWordStart,
  )
    ? activeWordStart
    : firstWordStart
  const showMarks = data.settings?.textUnderlines !== false
  const showGlosses = data.settings?.textGlossMarks !== false
  const furiganaMode = data.settings.furigana ?? 'off'
  const furiganaActive = furiganaVisible(furiganaMode, furiganaOpen)
  const translationsByKey = useMemo(
    () =>
      new Map(
        text.translations.map((item) => [`${item.start}-${item.end}`, item.text]),
      ),
    [text.translations],
  )
  const translationFor = (sentence: TextSentence) =>
    translationsByKey.get(`${sentence.start}-${sentence.end}`) ?? ''

  const toggleGlosses = () => {
    update((current) => ({
      ...current,
      settings: {
        ...current.settings,
        textGlossMarks: !showGlosses,
      },
    }))
  }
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
    if (!selectionMenu && !glossMenu) return
    const onDown = (event: PointerEvent) => {
      if (selectionMenuRef.current?.contains(event.target as Node)) return
      if (glossMenuRef.current?.contains(event.target as Node)) return
      setSelectionMenu(null)
      setGlossMenu(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectionMenu(null)
        setGlossMenu(null)
      }
    }
    const onScroll = () => {
      setSelectionMenu(null)
      setGlossMenu(null)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [selectionMenu, glossMenu])

  useEffect(() => {
    const close = () => {
      setPopover(null)
      setSelectionMenu(null)
      setGlossMenu(null)
    }
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [])

  const readSelection = useCallback((): TextSelection | null => {
    const container = readerRef.current
    const selected = window.getSelection()
    if (!container || !selected || selected.isCollapsed || selected.rangeCount === 0) {
      return null
    }
    const range = selected.getRangeAt(0)
    if (!container.contains(range.commonAncestorContainer)) return null
    const offsets = selectionOffsets(container, range)
    const raw = text.body.slice(offsets.start, offsets.end)
    const start = offsets.start + raw.length - raw.trimStart().length
    const end = offsets.end - (raw.length - raw.trimEnd().length)
    const selectedText = text.body.slice(start, end)
    if (!selectedText) return null
    return { text: selectedText, start, end }
  }, [text.body])

  const setGloss = (
    term: string,
    gloss: string | null,
    context?: GlossContext,
  ) => {
    update((current) => {
      const next = setTextGloss(current, text.id, term, gloss, {
        ...context,
        tokens: context?.tokens ?? tokens,
      })
      if (!gloss) return next
      return {
        ...next,
        settings: {
          ...next.settings,
          textGlossMarks: true,
        },
      }
    })
  }

  const handleContextMenu = (event: ReactMouseEvent<HTMLElement>) => {
    const gloss = (event.target as HTMLElement).closest<HTMLElement>('.text-gloss')
    const glossTerm = gloss?.dataset.glossTerm
    if (glossTerm) {
      event.preventDefault()
      event.stopPropagation()
      setSelectionMenu(null)
      setGlossMenu({
        term: glossTerm,
        x: Math.min(window.innerWidth - 220, Math.max(8, event.clientX)),
        y: Math.min(window.innerHeight - 140, Math.max(8, event.clientY)),
      })
      return
    }

    const selected = readSelection()
    if (!selected) {
      setSelectionMenu(null)
      return
    }
    event.preventDefault()
    event.stopPropagation()
    setSelectionMenu({
      ...selected,
      x: Math.min(window.innerWidth - 220, Math.max(8, event.clientX)),
      y: Math.min(window.innerHeight - 120, Math.max(8, event.clientY)),
    })
  }

  const editGloss = () => {
    if (!glossMenu) return
    const existing =
      findGlossEntry(text.glosses ?? [], glossMenu.term)?.gloss ?? ''
    setGlossEditor({ term: glossMenu.term, value: existing })
    setGlossMenu(null)
  }

  const openGlossFromSelection = () => {
    if (!selectionMenu || !showGlosses) return
    const existing =
      findGlossEntry(text.glosses ?? [], selectionMenu.text, {
        tokens,
        start: selectionMenu.start,
        end: selectionMenu.end,
      })?.gloss ?? ''
    setGlossEditor({
      term: selectionMenu.text,
      value: existing,
      start: selectionMenu.start,
      end: selectionMenu.end,
    })
    setSelectionMenu(null)
  }

  const removeGloss = () => {
    if (!glossMenu) return
    setGloss(glossMenu.term, null)
    setGlossMenu(null)
  }

  const copySelection = async () => {
    if (!selectionMenu) return
    await writeClipboardText(selectionMenu.text)
    setSelectionMenu(null)
  }

  const openDeckPicker = () => {
    if (!selectionMenu) return
    const template = classifyCardText(selectionMenu.text)
    if (!template) return
    const groups = deckGroupsForCard(template, availableDecks)
    if (groups.length === 0) {
      setError(t('texts.noSuitableDecks'))
      setSelectionMenu(null)
      return
    }
    const suggested = cardsMatchingText(selectionMenu.text, searchCards)[0]?.front
    setError(null)
    setTargetDeckId('')
    setCardTarget({
      start: selectionMenu.start,
      end: selectionMenu.end,
      surface: selectionMenu.text,
      front: suggested ?? selectionMenu.text,
      template,
    })
    setSelectionMenu(null)
  }

  const openPhrasePicker = () => {
    if (!selectionMenu) return
    const duplicates = findPhraseCardDuplicates(
      searchCards,
      selectionMenu.text,
    )
    if (duplicates.length > 0) {
      setError(null)
      setPreviewCard(duplicates[0])
      setSelectionMenu(null)
      return
    }
    const template: CardTemplate = 'phrase'
    const groups = deckGroupsForCard(template, availableDecks)
    if (groups.length === 0) {
      setError(t('texts.noSuitableDecks'))
      setSelectionMenu(null)
      return
    }
    const sentence = sentences.find(
      (item) =>
        item.start <= selectionMenu.start &&
        selectionMenu.end <= item.end,
    )
    const sourceSentence = sentence?.text ?? selectionMenu.text
    const sentenceTranslation = sentence ? translationFor(sentence).trim() : ''
    const fullSentence =
      Boolean(sentence) &&
      selectionMenu.text.trim() === sentence?.text.trim()
    const meaning =
      fullSentence && sentenceTranslation ? sentenceTranslation : undefined
    const origin: CardOrigin = {
      textId: text.id,
      textTitle: text.title,
      ...(text.source ? { textSource: text.source } : {}),
      quote: selectionMenu.text,
      start: selectionMenu.start,
      end: selectionMenu.end,
      sentence: sourceSentence,
      sentenceStart: sentence?.start ?? selectionMenu.start,
      sentenceEnd: sentence?.end ?? selectionMenu.end,
    }
    setError(null)
    setTargetDeckId('')
    setCardTarget({
      start: selectionMenu.start,
      end: selectionMenu.end,
      surface: selectionMenu.text,
      front: selectionMenu.text,
      template,
      note: sourceSentence,
      meaning,
      origin,
    })
    setSelectionMenu(null)
  }

  const startCard = () => {
    if (!cardTarget || !targetDeckId) return
    setManualRange({ start: cardTarget.start, end: cardTarget.end })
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
    window.getSelection()?.removeAllRanges()
  }

  const openProposalTarget = (
    proposal: TextCardProposal,
    start: number,
    end: number,
  ) => {
    const groups = deckGroupsForCard(proposal.template, availableDecks)
    if (groups.length === 0) {
      setError(t('texts.noSuitableDecks'))
      return false
    }
    setError(null)
    setTargetDeckId('')
    setCardTarget({
      start,
      end,
      surface: proposal.surface,
      front: proposal.front,
      template: proposal.template,
      kanaForm: proposal.kanaForm,
      reading: proposal.reading,
      readings: proposal.readings,
    })
    return true
  }

  const startCardFromPopover = async () => {
    if (!popover) return
    const source =
      sentences.find(
        (sentence) => sentence.start <= popover.start && popover.start < sentence.end,
      ) ?? { start: 0, end: text.body.length, text: text.body }
    const sentenceText = source.text
    const sentenceStart = source.start
    let hint = popover.hint
    if (!hint) {
      try {
        hint = await analyzeWordHint(
          sentenceText,
          popover.start - sentenceStart,
          popover.end - sentenceStart,
          {
            transcription: data.settings.defaultTranscription,
            ...(popover.fromMark ? { expandFragment: false } : {}),
          },
        )
      } catch {
        hint = { status: 'unknown', surface: popover.text }
      }
    }
    const proposal = proposalFromHint(hint)
    const duplicates = findTextCardDuplicates(searchCards, proposal)
    if (duplicates.length > 0) {
      setError(null)
      setPopover((current) =>
        current
          ? { ...current, text: proposal.surface, cardIds: duplicates.map((card) => card.id) }
          : current,
      )
      return
    }
    if (!openProposalTarget(proposal, popover.start, popover.end)) {
      setPopover(null)
      return
    }
    setPopover(null)
  }

  const closeCardForm = () => {
    setCardForm(null)
    setManualRange(null)
    window.getSelection()?.removeAllRanges()
  }

  const addManualMark = (cardId: string, start: number, end: number) => {
    update((current) => ({
      ...current,
      texts: current.texts.map((item) => {
        if (item.id !== text.id) return item
        const manual = item.marks.filter(
          (mark) => mark.manual && (mark.end <= start || end <= mark.start),
        )
        return {
          ...item,
          marks: [
            ...manual,
            { start, end, cardIds: [cardId], manual: true },
          ],
        }
      }),
    }))
  }

  const handleCardSaved = (card: Card) => {
    const range = manualRange
    if (range) addManualMark(card.id, range.start, range.end)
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
      y: Math.max(12, Math.min(window.innerHeight - 440, event.clientY + 12)),
      fromMark: true,
    })
  }

  const openTextPopover = useCallback(
    (value: string, start: number, end: number, x: number, y: number) => {
      const cards = isAuxiliaryFragment(text.body, start, value)
        ? searchCards.filter((card) => card.front.trim() === value)
        : cardsMatchingText(value, searchCards)
      const cardIds = cards.map((card) => card.id)
      setPopover({
        text: value,
        start,
        end,
        cardIds,
        x: Math.min(window.innerWidth - 300, Math.max(12, x)),
        y: Math.max(12, Math.min(window.innerHeight - 440, y)),
      })
      setSelectionMenu(null)
    },
    [searchCards, text.body],
  )

  const openWordPopover = (event: ReactMouseEvent, word: TextToken) => {
    const value = text.body.slice(word.start, word.end)
    openTextPopover(
      value,
      word.start,
      word.end,
      event.clientX,
      event.clientY + 12,
    )
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isContextKey =
        event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')
      if (!isContextKey) return
      const selected = readSelection()
      if (!selected) return
      event.preventDefault()
      const selection = window.getSelection()
      const range = selection?.rangeCount ? selection.getRangeAt(0) : null
      const rect =
        range && typeof range.getBoundingClientRect === 'function'
          ? range.getBoundingClientRect()
          : null
      const x = rect
        ? Math.min(window.innerWidth - 300, Math.max(12, rect.left))
        : 12
      const y = rect
        ? Math.max(12, Math.min(window.innerHeight - 440, rect.bottom + 8))
        : 12
      openTextPopover(selected.text, selected.start, selected.end, x, y)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openTextPopover, readSelection])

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
      surface: text.body.slice(start, end),
      start,
      end,
      kind: 'word',
      known: true,
    })
  }

  const renderPlain = (): ReactNode => (
    <GlossText
      text={text.body}
      glosses={showGlosses ? (text.glosses ?? []) : []}
      tokens={tokens}
      offset={0}
      furigana={furiganaActive}
    />
  )

  const handleReaderKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const container = readerRef.current
    if (!container) return
    const target = (event.target as HTMLElement).closest<HTMLElement>('.text-word')
    const activeElement =
      target ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement.closest<HTMLElement>('.text-word')
        : null)
    if (!activeElement || !container.contains(activeElement)) return

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const start = Number(activeElement.dataset.start)
      const end = Number(activeElement.dataset.end)
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
        return
      }
      const rect =
        typeof activeElement.getBoundingClientRect === 'function'
          ? activeElement.getBoundingClientRect()
          : null
      openTextPopover(
        text.body.slice(start, end),
        start,
        end,
        rect ? rect.left : 12,
        rect ? rect.bottom + 8 : 12,
      )
      return
    }

    if (
      event.key !== 'ArrowLeft' &&
      event.key !== 'ArrowRight' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return
    }
    const words = [
      ...container.querySelectorAll<HTMLElement>('.text-word'),
    ]
    const index = words.indexOf(activeElement)
    if (index < 0) return
    let nextIndex = index
    if (event.key === 'ArrowLeft') nextIndex = Math.max(0, index - 1)
    if (event.key === 'ArrowRight') nextIndex = Math.min(words.length - 1, index + 1)
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = words.length - 1
    if (nextIndex === index) return
    event.preventDefault()
    const next = words[nextIndex]
    next.focus()
    const nextStart = Number(next.dataset.start)
    if (Number.isFinite(nextStart)) setActiveWordStart(nextStart)
  }

  const renderWords = (start: number, end: number): ReactNode[] => {
    const parts: ReactNode[] = []
    for (const token of tokens) {
      if (token.end <= start) continue
      if (token.start >= end) break
      const clipStart = Math.max(token.start, start)
      const clipEnd = Math.min(token.end, end)
      if (clipEnd <= clipStart) continue
      const surface = text.body.slice(clipStart, clipEnd)
      const whole = clipStart === token.start && clipEnd === token.end
      if (whole && token.kind === 'word') {
        const reading = furiganaReadingForToken(token)
        parts.push(
          <span
            key={`word-${token.start}`}
            className="text-word"
            data-start={token.start}
            data-end={token.end}
            role="button"
            tabIndex={token.start === currentWordStart ? 0 : -1}
            onFocus={() => setActiveWordStart(token.start)}
          >
            {reading ? (
              <FuriganaText
                text={surface}
                reading={reading}
                visible={furiganaActive}
              />
            ) : (
              surface
            )}
          </span>,
        )
      } else {
        parts.push(<span key={`gap-${clipStart}`}>{surface}</span>)
      }
    }
    return parts
  }

  const renderMarked = (): ReactNode => {
    const parts: ReactNode[] = []
    let cursor = 0
    let markCount = 0
    for (const mark of marks) {
      if (mark.start > cursor) {
        parts.push(...renderWords(cursor, mark.start))
      }
      const fragment = text.body.slice(mark.start, mark.end)
      const hasCards = mark.cardIds.some((id) => cardsById.has(id))
      if (hasCards) {
        const alternate = markCount % 2 === 1
        markCount += 1
        parts.push(
          <button
            key={`mark-${mark.start}`}
            type="button"
            className={`text-mark${alternate ? ' is-alt' : ''}`}
            title={t('texts.showCard')}
            onClick={(event) => openPopover(event, mark)}
          >
            {renderTokenizedText(
              fragment,
              tokens,
              mark.start,
              furiganaActive,
              `mark-${mark.start}`,
            )}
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
      searchCards={searchCards}
      availableDecks={availableDecks}
      decksById={decksById}
      glosses={text.glosses ?? []}
      showGlosses={showGlosses}
      tokens={tokens}
      furigana={furiganaActive}
      transcription={data.settings.defaultTranscription}
      textId={text.id}
      textTitle={text.title}
      textSource={text.source}
      onToggleGlosses={toggleGlosses}
      onSetGloss={setGloss}
      onCardMarked={(card, start, end) =>
        addManualMark(card.id, start, end)
      }
    />
  )

  const popoverCards = popover
    ? popover.cardIds
        .map((id) => cardsById.get(id))
        .filter((card): card is Card => Boolean(card))
    : []

  const popoverSentence = popover
    ? sentences.find(
        (sentence) => sentence.start <= popover.start && popover.start < sentence.end,
      ) ?? { start: 0, end: text.body.length, text: text.body }
    : null

  const selectionKind = selectionMenu
    ? classifyCardText(selectionMenu.text)
    : null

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
            {text.source && (
              sourceHref ? (
                <a
                  className="text-source"
                  href={sourceHref}
                  target="_blank"
                  rel="noreferrer"
                  title={text.source}
                >
                  <Icon name="external" size={12} />
                  {t('texts.source')}
                </a>
              ) : (
                <span className="text-source">{text.source}</span>
              )
            )}
          </p>
        </div>
        <div className="page-head-actions">
          {furiganaMode === 'button' && (
            <button
              type="button"
              className={`furigana-toggle${furiganaOpen ? ' is-on' : ''}`}
              aria-pressed={furiganaOpen}
              aria-label={t('furigana.toggle')}
              title={t('furigana.toggle')}
              onClick={() => setFuriganaOpen((open) => !open)}
            >
              <Icon name="kana" size={13} />
              {t('furigana.toggle')}
            </button>
          )}
          <div className="segmented text-reader-modes">
            <button
              type="button"
              className={mode === 'text' ? 'active' : ''}
              aria-pressed={mode === 'text'}
              onClick={() => {
                setMode('text')
                setPopover(null)
                setSelectionMenu(null)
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
                setSelectionMenu(null)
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
                setSelectionMenu(null)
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
          {mode === 'text' && (text.glosses?.length ?? 0) > 0 && (
            <button
              type="button"
              className={`text-marks-icon${showGlosses ? ' is-on' : ''}`}
              aria-pressed={showGlosses}
              aria-label={t('texts.glossMarks')}
              title={t('texts.toggleGlossMarks')}
              onClick={toggleGlosses}
            >
              <Icon name="eye" size={16} />
            </button>
          )}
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
            className={`text-reader${
              cardMode && !showMarks ? ' hide-marks' : ''
            }`}
            ref={readerRef}
            onClick={handleReaderClick}
            onContextMenu={handleContextMenu}
            onKeyDown={handleReaderKeyDown}
          >
            {cardMode ? renderMarked() : renderPlain()}
          </article>
        </div>
      )}

      {createPortal(
        <>
          {selectionMenu && (
            <div
              ref={selectionMenuRef}
              className="context-menu"
              role="menu"
              aria-label={t('contextMenu.label')}
              style={{ left: selectionMenu.x, top: selectionMenu.y }}
              onContextMenu={(event) => event.preventDefault()}
            >
              <button
                type="button"
                role="menuitem"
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
                  role="menuitem"
                  className="context-menu-item"
                  onClick={openGlossFromSelection}
                >
                  <span>{t('texts.glossAction')}</span>
                  <Icon name="bookmark" size={14} />
                </button>
              )}
              {selectionKind && (
                <button
                  type="button"
                  role="menuitem"
                  className="context-menu-item"
                  onClick={openDeckPicker}
                >
                  <span>{t('texts.createCard')}</span>
                  <Icon name="plus" size={14} />
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className="context-menu-item"
                onClick={openPhrasePicker}
              >
                <span>{t('texts.createPhrase')}</span>
                <Icon name="plus" size={14} />
              </button>
            </div>
          )}

          {glossMenu && (
            <div
              ref={glossMenuRef}
              className="context-menu"
              role="menu"
              aria-label={t('texts.glossTitle')}
              style={{ left: glossMenu.x, top: glossMenu.y }}
              onContextMenu={(event) => event.preventDefault()}
            >
              <button
                type="button"
                role="menuitem"
                className="context-menu-item"
                onClick={editGloss}
              >
                <span>{t('texts.glossEdit')}</span>
                <Icon name="pencil" size={14} />
              </button>
              <div className="context-menu-separator" role="separator" />
              <button
                type="button"
                role="menuitem"
                className="context-menu-item"
                onClick={removeGloss}
              >
                <span>{t('texts.glossRemove')}</span>
                <Icon name="trash" size={14} />
              </button>
            </div>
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

              {popoverSentence && (
                <WordHint
                  sentence={popoverSentence.text}
                  start={popover.start - popoverSentence.start}
                  end={popover.end - popoverSentence.start}
                  transcription={data.settings.defaultTranscription}
                  expandFragment={!popover.fromMark}
                  onResolve={(hint) => {
                    const expanded =
                      !popover.fromMark &&
                      Boolean(hint.surface) &&
                      hint.surface !== popover.text
                    const cards = expanded
                      ? isAuxiliaryFragment(
                          text.body,
                          popover.start,
                          hint.surface,
                        )
                        ? searchCards.filter(
                            (card) => card.front.trim() === hint.surface,
                          )
                        : cardsMatchingText(hint.surface, searchCards)
                      : null
                    setPopover((current) =>
                      current &&
                      current.start === popover.start &&
                      current.end === popover.end
                        ? {
                            ...current,
                            hint,
                            ...(expanded && cards
                              ? {
                                  text: hint.surface,
                                  cardIds: cards.map((card) => card.id),
                                }
                              : {}),
                          }
                        : current,
                    )
                  }}
                />
              )}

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

              {popoverCards.length === 0 && (
                <div className="text-popover-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => void startCardFromPopover()}
                  >
                    <Icon name="plus" size={14} />
                    {t('texts.createCard')}
                  </button>
                </div>
              )}
            </div>
          )}
        </>,
        document.body,
      )}

      {glossEditor && (
        <GlossEditor
          term={glossEditor.term}
          initialValue={glossEditor.value}
          canRemove={Boolean(
            findGlossEntry(text.glosses ?? [], glossEditor.term, {
              tokens,
              start: glossEditor.start,
              end: glossEditor.end,
            }),
          )}
          onSave={(value) => {
            setGloss(glossEditor.term, value, {
              start: glossEditor.start,
              end: glossEditor.end,
            })
            setGlossEditor(null)
          }}
          onRemove={() => {
            setGloss(glossEditor.term, null, {
              start: glossEditor.start,
              end: glossEditor.end,
            })
            setGlossEditor(null)
          }}
          onClose={() => setGlossEditor(null)}
        />
      )}

      {cardTarget && (
        <Modal
          title={t('texts.createCardTitle')}
          subtitle={t('texts.createCardText', { word: cardTarget.front })}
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
        </Modal>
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
      {previewCard && (
        <CardPreview
          card={previewCard}
          deck={decksById.get(previewCard.deckId)}
          onClose={() => setPreviewCard(null)}
        />
      )}
    </div>
  )
}
