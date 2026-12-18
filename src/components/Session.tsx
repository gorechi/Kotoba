import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { QueueItem, Rating, RatingUndo, StudyMode } from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { cardMeaning, deckTitle } from '../lib/content'
import { cardSurfaces } from '../lib/card-display'
import {
  furiganaReadingForCard,
  furiganaVisible,
} from '../lib/furigana'
import { isKanjiTemplate, isPhraseTemplate } from '../lib/card-templates'
import { phrasePolitenessLabelKey } from '../lib/phrase-card'
import { intervalPreview } from '../lib/srs'
import { buildStudyQueue, showsFormsOnStudyCard } from '../lib/study'
import { useBrowseShortcuts } from './session/useBrowseShortcuts'
import { requeueAgain } from '../lib/session-queue'
import { formatDuration } from '../lib/utils'
import { speakJa, ttsAutoplayEnabled } from '../lib/tts'
import {
  answerMaxLength,
  answerPromptSurface,
  buildAnswerTargets,
  checkAnswer,
  diffAnswerText,
  transcriptionAnswerText,
  type AnswerCheckResult,
} from '../lib/answer-check'
import { FitText } from './FitText'
import { ReadingTypeBadge } from './ReadingTypeBadge'
import { Icon } from './Icon'
import { CardForm } from './CardForm'
import { CardFormsView } from './CardFormsView'
import { useSessionShortcuts } from './session/useSessionShortcuts'

const RATINGS: { rating: Rating; labelKey: string; key: string }[] = [
  { rating: 'again', labelKey: 'session.ratings.again', key: '1' },
  { rating: 'hard', labelKey: 'session.ratings.hard', key: '2' },
  { rating: 'good', labelKey: 'session.ratings.good', key: '3' },
  { rating: 'easy', labelKey: 'session.ratings.easy', key: '4' },
]

const RATING_BY_KEY: Record<string, Rating> = Object.fromEntries(
  RATINGS.map((item) => [item.key, item.rating]),
)

interface SessionProps {
  deckId: string
  items: QueueItem[]
  mode: StudyMode
  title?: string
  /** Свободный просмотр: без оценок, SRS, истории и экрана итогов. */
  browse?: boolean
  restartItems?: () => QueueItem[]
  /** Вызывается после запуска следующего подхода. */
  onRestart?: () => void
  onClose: () => void
}

interface SessionStats {
  reviews: number
  correct: number
  newCards: number
  startedAt: number
  inputAttempts: number
  inputCorrect: number
}

interface MistakeEntry {
  cardId: string
  count: number
}

interface SessionSnapshot {
  data: RatingUndo
  rating: Rating
  queue: QueueItem[]
  pos: number
  revealed: boolean
  finished: boolean
  stats: SessionStats
  mistakes: MistakeEntry[]
  shownAt: number
  answerValue: string
  answerStatus: AnswerCheckResult | null
}

const RATING_LABEL_KEY: Record<Rating, string> = {
  again: 'session.ratings.again',
  hard: 'session.ratings.hard',
  good: 'session.ratings.good',
  easy: 'session.ratings.easy',
}

export function Session({
  deckId,
  items,
  mode,
  title,
  browse = false,
  restartItems,
  onRestart,
  onClose,
}: SessionProps) {
  const { data, rateCard, undoRating, update, setSettings } = useStore()
  const { t } = useI18n()
  const [queue, setQueue] = useState<QueueItem[]>(items)
  const [pos, setPos] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [finished, setFinished] = useState(false)
  const [stats, setStats] = useState<SessionStats>({
    reviews: 0,
    correct: 0,
    newCards: 0,
    startedAt: Date.now(),
    inputAttempts: 0,
    inputCorrect: 0,
  })
  const [answerValue, setAnswerValue] = useState('')
  const [answerStatus, setAnswerStatus] = useState<AnswerCheckResult | null>(null)
  const answerInputRef = useRef<HTMLInputElement>(null)
  const answerMainRef = useRef<HTMLButtonElement>(null)
  const focusAnswerAfterUndoRef = useRef(false)
  const [lastRating, setLastRating] = useState<SessionSnapshot | null>(null)
  const [mistakes, setMistakes] = useState<MistakeEntry[]>([])
  const [mnemonicOpen, setMnemonicOpen] = useState(false)
  const [mnemonicEditing, setMnemonicEditing] = useState(false)
  const [mnemonicDraft, setMnemonicDraft] = useState('')
  const [readingRevealed, setReadingRevealed] = useState(false)
  const [furiganaOpen, setFuriganaOpen] = useState(false)
  const [editingCard, setEditingCard] = useState(false)
  const [suspendedNotice, setSuspendedNotice] = useState<string | null>(null)
  const shownAt = useRef(Date.now())

  const current = finished && !browse ? undefined : queue[pos]
  const card = current ? data.cards.find((item) => item.id === current.cardId) : undefined
  const meaningText = card ? cardMeaning(card, t) : ''
  const studyScript = data.settings.studyScript
  const readingInputOn = !browse && mode === 'reading' && data.settings.readingInput
  const answerTargets = useMemo(
    () => (card && readingInputOn ? buildAnswerTargets(card) : []),
    [card, readingInputOn],
  )
  const answerInputAvailable = readingInputOn && answerTargets.length > 0
  const answerChecked = answerInputAvailable && answerStatus !== null
  const baseSurfaces = card ? cardSurfaces(card, studyScript) : undefined
  const frontPrimary =
    answerInputAvailable && card
      ? answerPromptSurface(card)
      : baseSurfaces?.primary ?? card?.front ?? ''
  const frontSecondary = answerInputAvailable ? undefined : baseSurfaces?.secondary
  const answerMaxInputLength = answerInputAvailable
    ? answerMaxLength(answerTargets)
    : undefined
  const suggestedRating: Rating = answerStatus === 'correct' ? 'good' : 'again'
  const transcriptionDiff = useMemo(() => {
    if (!answerChecked || answerStatus === 'correct') return null
    const transcription = card?.reading.trim() ?? ''
    if (!transcription) return null
    const comparable = transcriptionAnswerText(answerValue, transcription)
    if (!comparable) return null
    return diffAnswerText(comparable, transcription).expected
  }, [answerChecked, answerStatus, answerValue, card?.reading])
  const cardShowsForms = card ? showsFormsOnStudyCard(card, data.settings) : false
  // Поле мнемоники есть у всех карточек, не только у встроенной каны.
  // В свободном просмотре карточку не редактируем.
  const canUseMnemonic = Boolean(card) && !browse
  const mnemonic = card?.mnemonic?.trim() ?? ''
  const deck =
    deckId === 'all' ? undefined : data.decks.find((item) => item.id === deckId)
  const deckName = title
    ? title
    : deckId === 'all'
      ? t('common.allKana')
      : deck
        ? deckTitle(deck, t)
        : t('session.deckFallback')
  const total = Math.max(1, queue.length)
  const isKanji = card ? isKanjiTemplate(card.template) : false
  const isPhrase = card ? isPhraseTemplate(card.template) : false
  const isWriting = !browse && mode === 'writing'
  const furiganaMode = data.settings.furigana ?? 'off'
  const furiganaActive = furiganaVisible(furiganaMode, furiganaOpen)
  const frontFuriganaReading =
    card && furiganaActive
      ? furiganaReadingForCard(card, frontPrimary)
      : ''
  const writingDifficulty = data.settings.writingDifficulty
  const hasMeaning = Boolean(meaningText)
  const cardReading = card?.reading.trim() ?? ''
  const firstReading = isKanji
    ? card?.readings.find((item) => item.kana.trim() || item.transcription.trim())
    : undefined
  const readingKana = firstReading?.kana.trim() ?? ''
  const readingTranscription = firstReading?.transcription.trim() ?? ''
  const writingPrompt = isKanji
    ? readingKana || readingTranscription || meaningText
    : hasMeaning
      ? meaningText
      : cardReading
  const writingReading = isKanji
    ? readingKana && readingTranscription
      ? readingTranscription
      : ''
    : cardReading && cardReading !== writingPrompt
      ? cardReading
      : ''
  const showWritingReading =
    Boolean(writingReading) && (readingRevealed || writingDifficulty === 'normal')
  const speakText = isKanji && readingKana ? readingKana : frontPrimary

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel()
    }
  }, [])

  useEffect(() => {
    setMnemonicOpen(false)
    setMnemonicEditing(false)
    setMnemonicDraft('')
    setReadingRevealed(false)
    setEditingCard(false)
  }, [card?.id, pos])

  useEffect(() => {
    if (!answerInputAvailable || answerStatus !== null || revealed) return
    if (editingCard || mnemonicEditing) return
    answerInputRef.current?.focus()
  }, [
    answerInputAvailable,
    answerStatus,
    editingCard,
    mnemonicEditing,
    revealed,
    card?.id,
    pos,
  ])

  useEffect(() => {
    if (!answerChecked) return
    if (focusAnswerAfterUndoRef.current) {
      focusAnswerAfterUndoRef.current = false
      answerInputRef.current?.focus()
      return
    }
    answerMainRef.current?.focus()
  }, [answerChecked, answerStatus])

  useEffect(() => {
    if (!suspendedNotice) return
    const timer = window.setTimeout(() => setSuspendedNotice(null), 6000)
    return () => window.clearTimeout(timer)
  }, [suspendedNotice])

  const openMnemonicEditor = () => {
    if (!card) return
    setMnemonicDraft(card.mnemonic ?? '')
    setMnemonicOpen(false)
    setMnemonicEditing(true)
  }

  const cancelMnemonicEditor = () => {
    setMnemonicEditing(false)
    setMnemonicDraft('')
  }

  const saveMnemonic = () => {
    if (!card) return
    const nextMnemonic = mnemonicDraft.trim()
    update((current) => ({
      ...current,
      cards: current.cards.map((item) =>
        item.id === card.id ? { ...item, mnemonic: nextMnemonic } : item,
      ),
    }))
    setMnemonicDraft('')
    setMnemonicEditing(false)
    setMnemonicOpen(false)
  }

  const removeMnemonic = () => {
    if (!card) return
    update((current) => ({
      ...current,
      cards: current.cards.map((item) =>
        item.id === card.id ? { ...item, mnemonic: '' } : item,
      ),
    }))
    setMnemonicDraft('')
    setMnemonicEditing(false)
    setMnemonicOpen(false)
  }

  const suspendCurrent = () => {
    if (!card) return
    const cardId = card.id
    update((current) => ({
      ...current,
      cards: current.cards.map((item) =>
        item.id === cardId ? { ...item, suspended: true } : item,
      ),
    }))
    const nextQueue = queue.filter((item) => item.cardId !== cardId)
    setQueue(nextQueue)
    setSuspendedNotice(cardId)
    setRevealed(false)
    setEditingCard(false)
    setAnswerValue('')
    setAnswerStatus(null)
    if (pos >= nextQueue.length) setFinished(true)
    else shownAt.current = Date.now()
  }

  const restoreSuspended = () => {
    if (!suspendedNotice) return
    const cardId = suspendedNotice
    update((current) => ({
      ...current,
      cards: current.cards.map((item) =>
        item.id === cardId ? { ...item, suspended: false } : item,
      ),
    }))
    setSuspendedNotice(null)
  }

  const toggleMnemonic = () => {
    if (!card) return
    if (mnemonicOpen || mnemonicEditing) {
      setMnemonicOpen(false)
      setMnemonicEditing(false)
      setMnemonicDraft('')
      return
    }
    if (!mnemonic) {
      openMnemonicEditor()
      return
    }
    setMnemonicOpen(true)
  }

  const rate = useCallback(
    (rating: Rating) => {
      if (finished || !current || !card) return
      const elapsed = Date.now() - shownAt.current
      const inputAttempt = answerInputAvailable && answerStatus !== null
      const inputCorrect = inputAttempt && answerStatus === 'correct'
      const ratingUndo = rateCard(
        card.id,
        rating,
        elapsed,
        mode,
        inputAttempt ? { correct: inputCorrect } : undefined,
      )
      if (ratingUndo) {
        setLastRating({
          data: ratingUndo,
          rating,
          queue,
          pos,
          revealed,
          finished,
          stats,
          mistakes,
          shownAt: shownAt.current,
          answerValue,
          answerStatus,
        })
      }
      if (rating === 'again' || (inputAttempt && !inputCorrect)) {
        setMistakes((prev) => {
          const existing = prev.find((entry) => entry.cardId === card.id)
          if (existing) {
            return prev.map((entry) =>
              entry.cardId === card.id ? { ...entry, count: entry.count + 1 } : entry,
            )
          }
          return [...prev, { cardId: card.id, count: 1 }]
        })
      }
      if (ratingUndo?.autoPaused) setSuspendedNotice(card.id)
      setStats((prev) => ({
        ...prev,
        reviews: prev.reviews + 1,
        correct: prev.correct + (rating === 'again' ? 0 : 1),
        newCards: prev.newCards + (current.isNew ? 1 : 0),
        inputAttempts: prev.inputAttempts + (inputAttempt ? 1 : 0),
        inputCorrect: prev.inputCorrect + (inputCorrect ? 1 : 0),
      }))

      let nextQueue = queue
      if (ratingUndo?.autoPaused) {
        // Автопауза исключает карточку из текущего подхода, а не только из будущих.
        nextQueue = queue.filter((item) => item.cardId !== card.id)
        setQueue(nextQueue)
      } else if (rating === 'again') {
        nextQueue = requeueAgain(queue, pos, card.id)
        if (nextQueue !== queue) setQueue(nextQueue)
      }

      setAnswerValue('')
      setAnswerStatus(null)
      if (pos + 1 >= nextQueue.length) {
        setFinished(true)
      } else {
        setPos(pos + 1)
        setRevealed(false)
        shownAt.current = Date.now()
      }
    },
    [
      answerInputAvailable,
      answerStatus,
      answerValue,
      card,
      current,
      finished,
      mistakes,
      mode,
      pos,
      queue,
      rateCard,
      revealed,
      stats,
    ],
  )

  const undoLastRating = useCallback(() => {
    if (!lastRating) return
    undoRating(lastRating.data)
    setQueue(lastRating.queue)
    setPos(lastRating.pos)
    setRevealed(lastRating.revealed)
    setFinished(lastRating.finished)
    setStats(lastRating.stats)
    setMistakes(lastRating.mistakes)
    setAnswerValue(lastRating.answerValue)
    setAnswerStatus(lastRating.answerStatus)
    focusAnswerAfterUndoRef.current = lastRating.answerStatus !== null
    shownAt.current = lastRating.shownAt
    setLastRating(null)
  }, [lastRating, undoRating])

  const autoplaySpeak = useCallback(() => {
    if (!ttsAutoplayEnabled(data.settings.ttsAutoplay, mode)) return
    if (!speakText.trim()) return
    void speakJa(speakText, { reportErrors: false })
  }, [data.settings.ttsAutoplay, mode, speakText])

  const submitAnswer = useCallback(() => {
    if (!answerInputAvailable || answerStatus !== null || revealed) return
    if (!answerValue.trim()) return
    setAnswerStatus(checkAnswer(answerTargets, answerValue))
    setRevealed(true)
    autoplaySpeak()
  }, [answerInputAvailable, answerStatus, answerTargets, answerValue, autoplaySpeak, revealed])

  const handleAnswerKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      if (answerStatus !== null) {
        if (event.key === 'Escape') {
          event.currentTarget.blur()
          return
        }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          rate(suggestedRating)
          return
        }
        const rating = RATING_BY_KEY[event.key]
        if (rating) {
          event.preventDefault()
          rate(rating)
        }
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        if (answerValue) setAnswerValue('')
        else event.currentTarget.blur()
        return
      }
      if (event.key !== 'Enter') return
      if (event.nativeEvent.isComposing || event.keyCode === 229) return
      event.preventDefault()
      submitAnswer()
    },
    [answerStatus, answerValue, rate, submitAnswer, suggestedRating],
  )

  const toggleInput = useCallback(() => {
    if (mode !== 'reading') return
    const next = !data.settings.readingInput
    setSettings({ readingInput: next })
    setAnswerValue('')
    setAnswerStatus(null)
    setRevealed(false)
    setReadingRevealed(false)
  }, [data.settings.readingInput, mode, setSettings])

  const revealAnswer = useCallback(() => {
    setRevealed(true)
    autoplaySpeak()
  }, [autoplaySpeak])

  const toggleAnswer = useCallback(() => {
    if (answerInputAvailable && !revealed) return
    if (revealed) {
      setRevealed(false)
      return
    }
    revealAnswer()
  }, [answerInputAvailable, revealed, revealAnswer])

  const goToCard = useCallback(
    (next: number) => {
      if (next < 0 || next >= queue.length) return
      setPos(next)
      setRevealed(false)
      setReadingRevealed(false)
      setAnswerValue('')
      setAnswerStatus(null)
      setMnemonicOpen(false)
      setMnemonicEditing(false)
      setMnemonicDraft('')
      shownAt.current = Date.now()
    },
    [queue.length],
  )

  const previousCard = useCallback(() => goToCard(pos - 1), [goToCard, pos])
  const nextCard = useCallback(() => goToCard(pos + 1), [goToCard, pos])

  useSessionShortcuts({
    finished,
    revealed,
    checked: answerChecked,
    mnemonicEditing,
    mnemonicOpen,
    canUndo: Boolean(lastRating),
    disabled: editingCard || browse,
    onClose,
    onUndo: undoLastRating,
    onToggleAnswer: toggleAnswer,
    onNext: () => rate(suggestedRating),
    onCancelMnemonic: cancelMnemonicEditor,
    onCloseMnemonic: () => setMnemonicOpen(false),
    onSpeak: () => speakJa(speakText),
    onRate: rate,
  })

  useBrowseShortcuts({
    enabled: browse,
    onClose,
    onToggleAnswer: toggleAnswer,
    onPrevious: previousCard,
    onNext: nextCard,
    onSpeak: () => speakJa(speakText),
  })

  const restartQueue = finished
    ? restartItems
      ? restartItems()
      : buildStudyQueue(
          data.cards,
          data.decks,
          deckId,
          data.history,
          data.settings,
          Date.now(),
        )
    : []

  const restart = () => {
    if (!restartQueue.length) return
    setQueue(restartQueue)
    setPos(0)
    setRevealed(false)
    setFinished(false)
    setStats({
      reviews: 0,
      correct: 0,
      newCards: 0,
      startedAt: Date.now(),
      inputAttempts: 0,
      inputCorrect: 0,
    })
    setLastRating(null)
    setMistakes([])
    setReadingRevealed(false)
    setAnswerValue('')
    setAnswerStatus(null)
    shownAt.current = Date.now()
    onRestart?.()
  }

  const mistakeRows = mistakes.flatMap((entry) => {
    const card = data.cards.find((item) => item.id === entry.cardId)
    if (!card) return []
    return [{ card, count: entry.count, isKanji: isKanjiTemplate(card.template) }]
  })

  const practiceMistakes = () => {
    if (!mistakeRows.length) return
    setQueue(mistakeRows.map(({ card }) => ({ cardId: card.id, isNew: false })))
    setPos(0)
    setRevealed(false)
    setFinished(false)
    setStats({
      reviews: 0,
      correct: 0,
      newCards: 0,
      startedAt: Date.now(),
      inputAttempts: 0,
      inputCorrect: 0,
    })
    setLastRating(null)
    setMistakes([])
    setReadingRevealed(false)
    setAnswerValue('')
    setAnswerStatus(null)
    shownAt.current = Date.now()
  }

  const accuracy = stats.reviews ? Math.round((stats.correct / stats.reviews) * 100) : 0
  const hasInputStats = stats.inputAttempts > 0
  const inputAccuracy = hasInputStats
    ? Math.round((stats.inputCorrect / stats.inputAttempts) * 100)
    : 0
  const doneAccuracy = hasInputStats ? inputAccuracy : accuracy

  const renderAnswerBody = (writing: boolean) => {
    if (!card) return null
    if (isPhrase) {
      return (
        <div className={`answer phrase-answer${writing ? ' answer-writing' : ''}`}>
          {writing && <div className="phrase-answer-front">{frontPrimary}</div>}
          {card.reading && (
            <div className="answer-reading">{card.reading}</div>
          )}
          {meaningText && (
            <div className="answer-meaning">{meaningText}</div>
          )}
          <div className="phrase-answer-meta">
            <div className="phrase-answer-detail">
              <span>{t('phraseForm.politeness')}:{' '}</span>
              <strong>
                {t(phrasePolitenessLabelKey(card.politeness ?? 'neutral'))}
              </strong>
            </div>
            {card.situation && (
              <div className="phrase-answer-detail">
                <span>{t('phraseForm.situation')}:{' '}</span>
                <strong>{card.situation}</strong>
              </div>
            )}
          </div>
          {card.note && <p className="answer-note">{card.note}</p>}
        </div>
      )
    }
    if (isKanji) {
      return (
        <div className={`answer kanji-answer${writing ? ' answer-writing' : ''}`}>
          {writing && (
            <div className="face-furigana answer-furigana">
              {frontFuriganaReading}
            </div>
          )}
          {writing && (
            <FitText
              className="answer-jp"
              text={frontPrimary}
              maxFontSize={110}
              minFontSize={20}
            />
          )}
          {meaningText && <div className="answer-meaning">{meaningText}</div>}
          {card.readings.length > 0 && (
            <div className="kanji-readings">
              {card.readings.map((item) => (
                <div className="kanji-reading" key={item.id}>
                  {item.kana && <span className="kanji-reading-kana">{item.kana}</span>}
                  {item.transcription && (
                    <span className="kanji-reading-transcription">{item.transcription}</span>
                  )}
                  <ReadingTypeBadge kanji={card.front} reading={item} />
                </div>
              ))}
            </div>
          )}
          {card.note && <p className="answer-note">{card.note}</p>}
          {!writing &&
            !meaningText &&
            card.readings.length === 0 &&
            !card.note && <div className="answer-meaning">{frontPrimary}</div>}
        </div>
      )
    }
    return (
      <div className={`answer${writing ? ' answer-writing' : ''}`}>
        {writing && (
          <div className="face-furigana answer-furigana">
            {frontFuriganaReading}
          </div>
        )}
        {writing && (
          <FitText
            className="answer-jp"
            text={frontPrimary}
            maxFontSize={110}
            minFontSize={20}
          />
        )}
        {card.reading && (
          <div className="answer-reading">
            {transcriptionDiff
              ? transcriptionDiff.map((segment, index) => (
                  <span
                    key={index}
                    className={segment.mismatch ? 'answer-diff-mismatch' : undefined}
                  >
                    {segment.text}
                  </span>
                ))
              : card.reading}
          </div>
        )}
        {meaningText && <div className="answer-meaning">{meaningText}</div>}
        {card.note && <p className="answer-note">{card.note}</p>}
        {cardShowsForms && (
          <CardFormsView card={card} compact scriptMode={studyScript} />
        )}
        {!writing &&
          !cardShowsForms &&
          !card.reading &&
          !meaningText &&
          !card.note && <div className="answer-meaning">{frontPrimary}</div>}
      </div>
    )
  }

  return (
    <div className={`session${browse ? ' session-browse' : ''}`}>
      <header className="session-head">
        <button
          className="icon-btn"
          onClick={onClose}
          aria-label={t('session.exit')}
          title={t('session.exitTitle')}
        >
          <Icon name="x" size={19} />
        </button>
        <div className="session-title">
          <span>{deckName}</span>
          {browse ? (
            <span className="mode-badge browse">{t('session.modeBrowse')}</span>
          ) : (
            <span className={`mode-badge ${mode}`}>
              {isWriting ? t('session.modeWriting') : t('session.modeReading')}
            </span>
          )}
          <span className="session-count">
            {browse
              ? `${queue.length ? pos + 1 : 0} / ${queue.length}`
              : finished
                ? queue.length
                : `${pos + 1} / ${queue.length}`}
          </span>
        </div>
        {!browse && !finished && !isWriting && (
          <button
            type="button"
            className={`keyboard-toggle${readingInputOn ? ' active' : ''}`}
            onClick={toggleInput}
            aria-pressed={readingInputOn}
            title={t('session.answerInput')}
            aria-label={t('session.answerInput')}
          >
            <Icon name="keyboard" size={22} />
          </button>
        )}
        {!browse && !finished && card && (
          <div className="session-tools">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setEditingCard(true)}
              title={t('session.editCard')}
              aria-label={t('session.editCard')}
            >
              <Icon name="pencil" size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={suspendCurrent}
              title={t('session.suspend')}
              aria-label={t('session.suspend')}
            >
              <Icon name="pause" size={17} />
            </button>
          </div>
        )}
        {!browse && (
          <div className="session-progress">
            <span style={{ width: `${finished ? 100 : Math.round((pos / total) * 100)}%` }} />
          </div>
        )}
      </header>

      {finished && !browse ? (
        <div className="session-done">
          <div className="done-jp" aria-hidden="true">
            できました
          </div>
          <div className="done-icon">
            <Icon name="sparkles" size={28} />
          </div>
          <h1>{t('session.doneTitle')}</h1>
          <p className="done-sub">{t('session.doneSub')}</p>

          <div className="done-stats">
            <div>
              <strong>{stats.reviews}</strong>
              <span>{t('session.cards')}</span>
            </div>
            <div>
              <strong>{doneAccuracy}%</strong>
              <span>{hasInputStats ? t('session.inputAccuracy') : t('session.accuracy')}</span>
            </div>
            <div>
              <strong>{stats.newCards}</strong>
              <span>{t('session.new')}</span>
            </div>
            <div>
              <strong>{formatDuration(Date.now() - stats.startedAt)}</strong>
              <span>{t('session.time')}</span>
            </div>
          </div>

          {mistakeRows.length > 0 && (
            <div className="mistake-review">
              <div className="mistake-head">
                <h2>{t('session.mistakesTitle')}</h2>
                <span className="badge badge-soft">{mistakeRows.length}</span>
              </div>
              <p className="mistake-sub">{t('session.mistakesSub')}</p>
              <div className="mistake-list">
                {mistakeRows.map(({ card: mistakeCard, count, isKanji: mistakeKanji }) => (
                  <div className="mistake-row" key={mistakeCard.id}>
                    <span className="mistake-front">
                      {cardSurfaces(mistakeCard, studyScript).primary}
                    </span>
                    <span className="mistake-meta">
                      {mistakeKanji ? (
                        mistakeCard.readings
                          .map((item) => item.kana)
                          .filter(Boolean)
                          .join('、') && (
                          <span className="mistake-reading">
                            {mistakeCard.readings
                              .map((item) => item.kana)
                              .filter(Boolean)
                              .join('、')}
                          </span>
                        )
                      ) : (
                        mistakeCard.reading && (
                          <span className="mistake-reading">{mistakeCard.reading}</span>
                        )
                      )}
                      {cardMeaning(mistakeCard, t) && (
                        <span className="mistake-meaning">{cardMeaning(mistakeCard, t)}</span>
                      )}
                    </span>
                    {count > 1 && <span className="mistake-count">×{count}</span>}
                    <button
                      type="button"
                      className="icon-btn mistake-say"
                      onClick={() =>
                        speakJa(
                          mistakeKanji && mistakeCard.readings[0]?.kana
                            ? mistakeCard.readings[0].kana
                            : cardSurfaces(mistakeCard, studyScript).primary,
                        )
                      }
                      title={t('session.listen')}
                      aria-label={t('session.listenAria', {
                        front: cardSurfaces(mistakeCard, studyScript).primary,
                      })}
                    >
                      <Icon name="speaker" size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="done-actions">
            {lastRating && (
              <button className="btn btn-ghost btn-lg" onClick={undoLastRating}>
                <Icon name="rotate" size={16} />
                {t('session.undo', { rating: t(RATING_LABEL_KEY[lastRating.rating]) })}
              </button>
            )}
            <button
              className={`btn btn-lg ${mistakeRows.length > 0 ? 'btn-ghost' : 'btn-primary'}`}
              onClick={onClose}
            >
              {t('session.doneButton')}
            </button>
            {mistakeRows.length > 0 && (
              <button className="btn btn-primary btn-lg" onClick={practiceMistakes}>
                <Icon name="rotate" size={16} />
                {t('session.practiceMistakes')}
              </button>
            )}
            {restartQueue.length > 0 && (
              <button className="btn btn-ghost btn-lg" onClick={restart}>
                {t('session.another')}
              </button>
            )}
          </div>
        </div>
      ) : card ? (
        <div className={`session-body${browse ? ' session-body-browse' : ''}`}>
          <div className="flashcard-wrap">
            <div
              className={`flashcard${revealed ? ' flipped' : ''}${
                answerInputAvailable ? ' no-flip' : ''
              }`}
              onClick={answerInputAvailable ? undefined : toggleAnswer}
            >
              <div className="face face-front">
                <div className="face-top">
                  <span className="face-deck">{deckName}</span>
                  <div className="face-top-right">
                    {!browse && current?.isNew && (
                      <span className="badge badge-soft">{t('session.newBadge')}</span>
                    )}
                    {!isWriting && furiganaMode === 'button' && (
                      <button
                        type="button"
                        className={`furigana-toggle${furiganaOpen ? ' is-on' : ''}`}
                        onClick={(event) => {
                          event.stopPropagation()
                          setFuriganaOpen((open) => !open)
                        }}
                        title={t('furigana.toggle')}
                        aria-label={t('furigana.toggle')}
                        aria-pressed={furiganaOpen}
                      >
                        <Icon name="kana" size={13} />
                        {t('furigana.toggle')}
                      </button>
                    )}
                    {canUseMnemonic && !isWriting && (
                      <button
                        type="button"
                        className={`icon-btn mnemonic-btn${mnemonic ? ' has-mnemonic' : ''}${
                          mnemonicOpen || mnemonicEditing ? ' active' : ''
                        }`}
                        onClick={(event) => {
                          event.stopPropagation()
                          toggleMnemonic()
                        }}
                        title={
                          !mnemonic
                            ? t('session.mnemonicAdd')
                            : mnemonicOpen || mnemonicEditing
                              ? t('session.mnemonicHide')
                              : t('session.mnemonicShow')
                        }
                        aria-label={
                          !mnemonic
                            ? t('session.mnemonicAdd')
                            : mnemonicOpen || mnemonicEditing
                              ? t('session.mnemonicHide')
                              : t('session.mnemonicShow')
                        }
                        aria-expanded={mnemonicOpen || mnemonicEditing}
                      >
                        <Icon name={mnemonic ? 'bulb' : 'plus'} size={16} />
                      </button>
                    )}
                  </div>
                </div>
                {isWriting ? (
                  <div className="writing-prompt">
                    <span className="writing-instruction">
                      {isKanji
                        ? t('session.writeKanji')
                        : hasMeaning
                          ? t('session.writeJapanese')
                          : cardReading
                            ? t('session.writeKana')
                            : t('session.noHint')}
                    </span>
                    {writingPrompt ? (
                      <div className="writing-word">{writingPrompt}</div>
                    ) : (
                      <div className="writing-empty">
                        {isKanji ? t('session.noKanjiReading') : t('session.noCardReading')}
                      </div>
                    )}
                    {showWritingReading && (
                      <div className="writing-reading">{writingReading}</div>
                    )}
                    {!showWritingReading && writingReading && (
                      <button
                        type="button"
                        className="writing-reveal"
                        onClick={(event) => {
                          event.stopPropagation()
                          setReadingRevealed(true)
                        }}
                      >
                        <Icon name="bulb" size={15} />
                        {t('session.showTranscription')}
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="face-furigana">
                      {furiganaActive ? frontFuriganaReading : ''}
                    </div>
                    {isPhrase ? (
                      <div className="phrase-front">{frontPrimary}</div>
                    ) : (
                      <FitText
                        className={`kana-front${isKanji ? ' kanji-front' : ''}`}
                        text={frontPrimary}
                        maxFontSize={150}
                        minFontSize={18}
                      />
                    )}
                    {frontSecondary && (
                      <div className="face-secondary">{frontSecondary}</div>
                    )}

                    {canUseMnemonic && (mnemonicEditing || mnemonicOpen) && (
                      <div className="mnemonic-panel" onClick={(event) => event.stopPropagation()}>
                        {mnemonicEditing ? (
                          <form
                            className="mnemonic-form"
                            onSubmit={(event) => {
                              event.preventDefault()
                              saveMnemonic()
                            }}
                          >
                            <label className="mnemonic-label" htmlFor={`mnemonic-${card.id}`}>
                              {t('session.mnemonicLabel')}
                            </label>
                            <textarea
                              id={`mnemonic-${card.id}`}
                              className="mnemonic-input"
                              value={mnemonicDraft}
                              onChange={(event) => setMnemonicDraft(event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === 'Escape') {
                                  event.preventDefault()
                                  event.stopPropagation()
                                  cancelMnemonicEditor()
                                }
                                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                                  event.preventDefault()
                                  saveMnemonic()
                                }
                              }}
                              placeholder={t('session.mnemonicPlaceholder')}
                              rows={2}
                              maxLength={240}
                              autoFocus
                            />
                            <div className="mnemonic-actions">
                              {mnemonic && (
                                <button
                                  type="button"
                                  className="btn btn-danger-ghost btn-small"
                                  onClick={removeMnemonic}
                                >
                                  {t('common.delete')}
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-ghost btn-small"
                                onClick={cancelMnemonicEditor}
                              >
                                {t('common.cancel')}
                              </button>
                              <button type="submit" className="btn btn-primary btn-small">
                                {t('common.save')}
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="mnemonic-view">
                            <p className="mnemonic-text">{mnemonic}</p>
                            <button
                              type="button"
                              className="icon-btn mnemonic-edit-btn"
                              onClick={openMnemonicEditor}
                              title={t('session.mnemonicEdit')}
                              aria-label={t('session.mnemonicEdit')}
                            >
                              <Icon name="pencil" size={15} />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                <div className="face-bottom">
                  {!isWriting && (!answerInputAvailable || answerStatus !== null) && (
                    <button
                      className="icon-btn speak"
                      onClick={(event) => {
                        event.stopPropagation()
                        speakJa(speakText)
                      }}
                      title={t('session.listen')}
                      aria-label={t('session.listen')}
                    >
                      <Icon name="speaker" size={19} />
                    </button>
                  )}
                  {!answerInputAvailable && (
                    <span className="face-hint">
                      {isWriting ? t('session.checkYourself') : t('session.flipHint')}
                    </span>
                  )}
                </div>
              </div>

              <div
                className={`face face-back${
                  answerChecked
                    ? answerStatus === 'correct'
                      ? ' answer-correct'
                      : ' answer-wrong'
                    : ''
                }`}
              >
                <div className="face-top">
                  <span className="face-deck">{t('session.answer')}</span>
                  {isWriting && furiganaMode === 'button' && (
                    <div className="face-top-right">
                      <button
                        type="button"
                        className={`furigana-toggle${furiganaOpen ? ' is-on' : ''}`}
                        onClick={(event) => {
                          event.stopPropagation()
                          setFuriganaOpen((open) => !open)
                        }}
                        title={t('furigana.toggle')}
                        aria-label={t('furigana.toggle')}
                        aria-pressed={furiganaOpen}
                      >
                        <Icon name="kana" size={13} />
                        {t('furigana.toggle')}
                      </button>
                    </div>
                  )}
                  {!isWriting && <span className="face-jp-small">{frontPrimary}</span>}
                </div>
                {renderAnswerBody(isWriting)}
                <div className="face-bottom">
                  <button
                    className="icon-btn speak"
                    onClick={(event) => {
                      event.stopPropagation()
                      speakJa(speakText)
                    }}
                    title={t('session.listen')}
                    aria-label={t('session.listen')}
                  >
                    <Icon name="speaker" size={19} />
                  </button>
                  {!answerInputAvailable && (
                    <span className="face-hint">{t('session.flipBack')}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {answerInputAvailable && (!revealed || answerChecked) && (
            <div className={`answer-panel${answerChecked ? ' is-checked' : ''}`}>
              <div className="answer-input-row">
                <input
                  ref={answerInputRef}
                  type="text"
                  className={`answer-input${answerChecked ? ' is-checked' : ''}`}
                  value={answerValue}
                  readOnly={answerChecked}
                  onChange={(event) => setAnswerValue(event.target.value)}
                  onKeyDown={handleAnswerKeyDown}
                  placeholder={t('session.answerPlaceholder')}
                  aria-label={t('session.answerInput')}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  maxLength={answerMaxInputLength}
                />
                <button
                  ref={answerMainRef}
                  type="button"
                  className="btn btn-primary answer-check-btn"
                  onClick={answerChecked ? () => rate(suggestedRating) : submitAnswer}
                  disabled={!answerChecked && !answerValue.trim()}
                >
                  {answerChecked ? t('session.next') : t('session.checkAnswer')}
                </button>
              </div>
              <div className="answer-input-hint">{t('session.answerHint')}</div>
              <button
                type="button"
                className="answer-skip-btn"
                onClick={revealAnswer}
                disabled={answerChecked}
                aria-hidden={answerChecked || undefined}
                tabIndex={answerChecked ? -1 : undefined}
              >
                {t('session.showAnswer')}
              </button>
              <span className="sr-only" role="status" aria-live="polite">
                {answerChecked
                  ? t(
                      answerStatus === 'correct'
                        ? 'session.resultCorrect'
                        : answerStatus === 'almost'
                          ? 'session.resultAlmost'
                          : 'session.resultWrong',
                    )
                  : ''}
              </span>
            </div>
          )}

          {browse ? (
            <div className="browse-nav-wrap">
              <div className="browse-nav">
                <button
                  type="button"
                  className="btn btn-ghost browse-prev"
                  onClick={previousCard}
                  disabled={pos <= 0}
                  aria-label={t('session.browsePrev')}
                >
                  <Icon name="chevron-left" size={18} />
                  <span>{t('session.browsePrev')}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary browse-flip"
                  onClick={toggleAnswer}
                >
                  {revealed ? t('session.browseHide') : t('session.browseFlip')}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost browse-next"
                  onClick={nextCard}
                  disabled={pos >= queue.length - 1}
                  aria-label={t('session.browseNext')}
                >
                  <span>{t('session.browseNext')}</span>
                  <Icon name="chevron-right" size={18} />
                </button>
              </div>
              <div className="browse-hint">{t('session.browseHint')}</div>
            </div>
          ) : (
          <div className={`session-actions${answerInputAvailable ? ' input-mode' : ''}`}>
            <div className="session-actions-main">
              {answerChecked ? (
                <div className="rating-row">
                  {RATINGS.map((item) => (
                    <button
                      key={item.rating}
                      className={`rate-btn rate-${item.rating}${
                        item.rating === suggestedRating ? ' suggested' : ''
                      }`}
                      onClick={() => rate(item.rating)}
                    >
                      <span className="rate-top">
                        <b>{t(item.labelKey)}</b>
                        <kbd>{item.key}</kbd>
                      </span>
                      <span className="rate-interval">
                        {intervalPreview(card.srs, item.rating, data.settings.srs)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : revealed ? (
                <div className="rating-row">
                  {RATINGS.map((item) => (
                    <button
                      key={item.rating}
                      className={`rate-btn rate-${item.rating}`}
                      onClick={() => rate(item.rating)}
                    >
                      <span className="rate-top">
                        <b>{t(item.labelKey)}</b>
                        <kbd>{item.key}</kbd>
                      </span>
                      <span className="rate-interval">
                        {intervalPreview(card.srs, item.rating, data.settings.srs)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : answerInputAvailable ? null : (
                <button
                  className="btn btn-primary btn-lg show-answer"
                  onClick={revealAnswer}
                >
                  {t('session.showAnswer')}
                  <kbd>{t('session.space')}</kbd>
                </button>
              )}
            </div>

            <div className="undo-slot">
              {lastRating && (
                <button
                  className="undo-rating"
                  onClick={undoLastRating}
                  title={t('session.undoTitle')}
                >
                  <Icon name="rotate" size={13} />
                  {t('session.undo', { rating: t(RATING_LABEL_KEY[lastRating.rating]) })}
                  <kbd>Ctrl Z</kbd>
                </button>
              )}
            </div>
          </div>
          )}
        </div>
      ) : (
        <div className="session-done">
          <h1>{t('session.cardsDone')}</h1>
          <button className="btn btn-primary" onClick={onClose}>
            {t('session.doneButton')}
          </button>
        </div>
      )}

      {!browse && editingCard && card && (
        <CardForm
          deckId={card.deckId}
          card={card}
          onClose={() => setEditingCard(false)}
        />
      )}

      {suspendedNotice && (
        <div className="session-notice" role="status">
          <span>{t('session.suspendedNotice')}</span>
          <button type="button" onClick={restoreSuspended}>
            {t('session.suspendedUndo')}
          </button>
        </div>
      )}
    </div>
  )
}
