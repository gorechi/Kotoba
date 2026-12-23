import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import type {
  AdjectiveClass,
  AdjectiveFormKey,
  Card,
  CardReading,
  CardTemplate,
  KanjiReadingType,
  PhrasePoliteness,
  VerbClass,
  VerbFormKey,
} from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { cardMeaning, deckTitle, isProtectedDeck } from '../lib/content'
import {
  CARD_TEMPLATES,
  USER_CARD_TEMPLATES,
  WORD_LIKE_USER_TEMPLATES,
  cardTemplateCapabilities,
  cardTemplateName,
  isKanjiTemplate,
  isPhraseTemplate,
  isWordLikeTemplate,
  templateUsesGeneratedForms,
  isCheckedCardTemplate,
} from '../lib/card-templates'
import { PHRASE_POLITENESS_OPTIONS } from '../lib/phrase-card'
import { linkedWordsForKanji, kanjiCardsForWord } from '../lib/card-links'
import {
  formValuesForCard,
  formValuesFromFront,
  formsForSave,
  isKanaOnly,
  primaryWord,
} from '../lib/card-forms'
import {
  VERB_FORMS,
  detectVerbClass,
  generateVerbForms,
  verbFormOverrides,
} from '../lib/verb-forms'
import {
  ADJECTIVE_FORMS,
  adjectiveFormOverrides,
  detectAdjectiveClass,
  generateAdjectiveForms,
} from '../lib/adjective-forms'
import { freshSrs } from '../lib/srs'
import { detectKanaScript } from '../lib/kana-script'
import { isSingleKanji } from '../lib/card-text'
import {
  kanjiReadingsFor,
  normalizeReadingKana,
  readingTypeFor,
} from '../lib/kanji-readings'
import { guessKanaMode, suggestReading, type KanaMode } from '../lib/romaji'
import { convertKanaInput, finalizeKanaInput } from '../lib/cyrillic-input'
import { toCyrillic } from '../lib/cyrillic'
import { findDuplicateCards, duplicateOutcome } from '../lib/duplicates'
import {
  detectTemplateCheck,
  dictionaryAdjectiveClass,
  dictionaryVerbClass,
  findBaseFormCandidates,
  matchingAdjectiveForm,
  matchingVerbForm,
  type BaseFormCandidate,
  type DictionaryReading,
  type TemplateCheck,
} from '../lib/analysis'
import { uid } from '../lib/utils'
import { toRomaji } from 'wanakana'
import { FitText } from './FitText'
import { Icon } from './Icon'
import { KanaInput } from './KanaInput'
import { Select } from './Select'
import { TagInput } from './TagInput'
import { DuplicateCardsDialog, DuplicateDenyDialog } from './DuplicateCardsDialog'
import { CardPreview } from './CardPreview'
import { PhraseBreakdownPanel } from './PhraseBreakdownPanel'
import { WordKanjiPanel } from './WordKanjiPanel'
import { useGeneratedForms } from './useGeneratedForms'
import { BaseFormSuggestion } from './card-form/BaseFormSuggestion'
import { CardFormSidePanel } from './card-form/CardFormSidePanel'
import { KanjiCardSections } from './card-form/KanjiCardSections'
import { TemplateCheckNotice } from './card-form/TemplateCheckNotice'
import { useReadingSuggestions } from './useReadingSuggestions'
import { usePhraseReading } from './usePhraseReading'
import { usePhraseBreakdown } from './usePhraseBreakdown'
import type { TextCardProposal } from '../lib/text-card'
import { Modal } from './Modal'

interface CardFormProps {
  deckId: string
  card?: Card | null
  initialFront?: string
  /** Естественный перевод новой карточки, если он уже известен. */
  initialMeaning?: string
  /** Написание каной для слово-подобного шаблона. */
  initialKanaForm?: string
  /** Чтение (транскрипция) новой карточки. */
  initialReading?: string
  /** Чтения кандзи для новой карточки-иероглифа. */
  initialReadings?: CardReading[]
  /** Шаблон новой карточки. Для существующей берётся из card. */
  initialTemplate?: CardTemplate
  /** Разрешить выбрать колоду для новой карточки. */
  allowDeckChange?: boolean
  /** Колода по умолчанию, если разрешён выбор. */
  initialDeckId?: string
  /** Показывать в выборе колоды только колоды этих шаблонов. */
  deckTemplates?: CardTemplate[]
  /** Новое слово должно содержать эту подстроку (например, кандзи). */
  requireContain?: string
  /** Какие шаблоны доступны в селекторе. */
  allowedTemplates?: CardTemplate[]
  /** Префикс DOM-id, чтобы вложенные формы не конфликтовали. */
  idPrefix?: string
  onSaved?: (card: Card) => void
  onClose: () => void
}

function emptyReading(): CardReading {
  return { id: uid('reading'), kana: '', transcription: '' }
}

function transcribeReading(
  kana: string,
  transcription: 'romaji' | 'cyrillic',
): string {
  return transcription === 'cyrillic'
    ? toCyrillic(kana)
    : toRomaji(kana).toLowerCase()
}

function readingsSignature(readings: CardReading[]): string {
  return readings
    .map((item) => `${item.kana}\u0000${item.type ?? ''}`)
    .join('\u0001')
}

/** Чтения кандзи из KANJIDIC2 для строк формы: он, кун, имя. */
function kanjiReadingsForForm(
  kanji: string,
  transcription: 'romaji' | 'cyrillic',
): CardReading[] {
  const source = kanjiReadingsFor(kanji)
  const entries: Array<{ kana: string; type: KanjiReadingType }> = [
    ...(source.on ?? []).map((kana) => ({ kana, type: 'on' as const })),
    ...(source.kun ?? []).map((kana) => ({ kana, type: 'kun' as const })),
    ...(source.nanori ?? []).map((kana) => ({ kana, type: 'nanori' as const })),
  ]
  const seen = new Set<string>()
  const rows: CardReading[] = []
  for (const entry of entries) {
    const kana = normalizeReadingKana(entry.kana)
    if (!kana) continue
    const key = `${entry.type}\u0000${kana}`
    if (seen.has(key)) continue
    seen.add(key)
    rows.push({
      id: uid('reading'),
      kana,
      transcription: transcribeReading(kana, transcription),
      type: entry.type,
    })
  }
  return rows
}

/** Общая форма карточки: поля зависят от выбранного шаблона. */
export function CardForm({
  deckId,
  card,
  initialFront,
  initialMeaning,
  initialKanaForm,
  initialReading,
  initialReadings,
  initialTemplate,
  allowDeckChange = false,
  initialDeckId,
  deckTemplates,
  requireContain,
  allowedTemplates,
  idPrefix = 'card',
  onSaved,
  onClose,
}: CardFormProps) {
  const { data, update, trackWork } = useStore()
  const { t } = useI18n()
  const [selectedDeckId, setSelectedDeckId] = useState(() =>
    allowDeckChange ? (initialDeckId ?? '') : deckId,
  )
  const deck = data.decks.find((item) => item.id === selectedDeckId)
  const defaultTranscription: 'romaji' | 'cyrillic' = data.settings.defaultTranscription
  const deckTags = useMemo(() => {
    const set = new Set<string>()
    data.cards
      .filter((item) => item.deckId === selectedDeckId)
      .forEach((item) => item.tags.forEach((tag) => set.add(tag)))
    return [...set].sort()
  }, [data.cards, selectedDeckId])

  const startFront = card?.front ?? initialFront ?? ''
  const startValues = card
    ? formValuesForCard(card)
    : initialKanaForm !== undefined
      ? {
          main: initialKanaForm,
          kanji: isKanaOnly(startFront) ? '' : startFront.trim(),
        }
      : formValuesFromFront(startFront)
  const rawStartTemplate =
    card?.template ?? initialTemplate ?? deck?.defaultTemplate ?? 'word'
  const [template, setTemplate] = useState<CardTemplate>(
    !card && rawStartTemplate === 'kana' ? 'word' : rawStartTemplate,
  )
  const isKanji = isKanjiTemplate(template)
  const isPhrase = isPhraseTemplate(template)
  const isWordLike = isWordLikeTemplate(template)
  const [front, setFront] = useState(
    isWordLike ? startValues.main : startFront,
  )
  const [kanjiForm, setKanjiForm] = useState(
    isWordLike ? startValues.kanji : '',
  )
  const [reading, setReading] = useState(
    card?.reading ?? initialReading ?? '',
  )
  const [meaning, setMeaning] = useState(() =>
    card ? cardMeaning(card, t) : (initialMeaning ?? ''),
  )
  const [note, setNote] = useState(card?.note ?? '')
  const [literal, setLiteral] = useState(card?.literal ?? '')
  const [situation, setSituation] = useState(card?.situation ?? '')
  const [expectedResponse, setExpectedResponse] = useState(
    card?.expectedResponse ?? '',
  )
  const [politeness, setPoliteness] = useState<PhrasePoliteness>(
    card?.politeness ?? 'neutral',
  )
  const [tags, setTags] = useState<string[]>(card?.tags ?? [])
  const [observedForms, setObservedForms] = useState<string[]>(
    card?.observedForms ?? [],
  )
  const [baseCandidates, setBaseCandidates] = useState<BaseFormCandidate[]>([])
  const [baseCandidateIndex, setBaseCandidateIndex] = useState(0)
  const [templateCheck, setTemplateCheck] =
    useState<TemplateCheck | null>(null)
  const [formsVisible, setFormsVisible] = useState(() =>
    Boolean(startFront.trim()),
  )
  const [keptBase, setKeptBase] = useState<BaseFormCandidate | null>(null)
  const dismissedBaseRef = useRef('')
  const suggestionRequestRef = useRef(0)
  const skipAutoReadingRef = useRef(Boolean(initialReading && !card))
  const meaningRef = useRef<HTMLInputElement>(null)
  const readingInputRef = useRef<HTMLInputElement>(null)
  const readingHintTriggerRef = useRef<HTMLButtonElement>(null)
  const readingHintsRef = useRef<HTMLDivElement>(null)
  const [readingHintsOpen, setReadingHintsOpen] = useState(false)
  const [frontMode, setFrontMode] = useState<KanaMode>(() =>
    guessKanaMode(initialKanaForm ?? startFront, 'hiragana'),
  )
  const dictionaryEntry =
    templateCheck?.status === 'ok' && templateCheck.exact
      ? templateCheck.entry
      : undefined
  const dictionaryVerb = dictionaryEntry
    ? dictionaryVerbClass(dictionaryEntry)
    : undefined
  const dictionaryAdjective = dictionaryEntry
    ? dictionaryAdjectiveClass(dictionaryEntry)
    : undefined
  const detectVerb = useCallback(
    (word: string, reading: string) =>
      dictionaryVerb ?? detectVerbClass(word, reading),
    [dictionaryVerb],
  )
  const detectAdjective = useCallback(
    (word: string) => dictionaryAdjective ?? detectAdjectiveClass(word),
    [dictionaryAdjective],
  )
  const wordFront = isWordLike ? primaryWord(front, kanjiForm) : front
  const readingSuggestionWord = !card && isWordLike ? wordFront : ''
  const wordReadingSuggestions = useReadingSuggestions(readingSuggestionWord)
  const phraseReadingSuggestions = usePhraseReading(front, isPhrase)
  const readingSuggestions = isPhrase
    ? phraseReadingSuggestions
    : wordReadingSuggestions
  useEffect(() => {
    setReadingHintsOpen(false)
  }, [readingSuggestionWord])
  useEffect(() => {
    if (readingSuggestions.length === 0) setReadingHintsOpen(false)
  }, [readingSuggestions.length])
  useEffect(() => {
    if (!readingHintsOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (readingHintsRef.current?.contains(event.target as Node)) return
      setReadingHintsOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setReadingHintsOpen(false)
      readingHintTriggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [readingHintsOpen])
  const formsFront = keptBase ? keptBase.base : wordFront
  const formsReading = keptBase?.reading
    ? toRomaji(keptBase.reading).toLowerCase()
    : reading
  const initialVerbClass =
    card?.verbClass ?? detectVerbClass(startFront, card?.reading ?? '')
  const verbForms = useGeneratedForms<VerbClass, VerbFormKey>({
    active: template === 'verb',
    front: formsFront,
    reading: formsReading,
    cardFront: card?.front ?? '',
    storedClass: card?.verbClass,
    storedOverrides: card?.verbForms,
    initialClass: initialVerbClass,
    initialValues: {
      ...generateVerbForms(startFront, initialVerbClass, card?.reading ?? ''),
      ...(card?.verbForms ?? {}),
    },
    detect: detectVerb,
    generate: generateVerbForms,
  })
  const initialAdjectiveClass =
    card?.adjectiveClass ?? detectAdjectiveClass(startFront)
  const adjectiveForms = useGeneratedForms<AdjectiveClass, AdjectiveFormKey>({
    active: template === 'adjective',
    front: formsFront,
    reading: formsReading,
    cardFront: card?.front ?? '',
    storedClass: card?.adjectiveClass,
    storedOverrides: card?.adjectiveForms,
    initialClass: initialAdjectiveClass,
    initialValues: {
      ...generateAdjectiveForms(startFront, initialAdjectiveClass),
      ...(card?.adjectiveForms ?? {}),
    },
    detect: detectAdjective,
    generate: generateAdjectiveForms,
  })
  const [readings, setReadings] = useState<CardReading[]>(() =>
    card?.readings.length
      ? card.readings
      : initialReadings?.length
        ? initialReadings
        : [emptyReading()],
  )
  const [readingModes, setReadingModes] = useState<Record<string, KanaMode>>({})
  const [linkedPreview, setLinkedPreview] = useState<Card | null>(null)
  const [breakdownPreview, setBreakdownPreview] = useState<Card | null>(null)
  const [addWordOpen, setAddWordOpen] = useState(false)
  const [kanjiPreview, setKanjiPreview] = useState<Card | null>(null)
  const [createKanji, setCreateKanji] = useState<string | null>(null)
  const [createBreakdownToken, setCreateBreakdownToken] =
    useState<TextCardProposal | null>(null)
  const [error, setError] = useState('')
  const linkedWords = useMemo(
    () => (isKanji ? linkedWordsForKanji(data.cards, front) : []),
    [data.cards, front, isKanji],
  )
  const wordKanjiLinks = useMemo(
    () =>
      isKanji || isPhrase
        ? []
        : kanjiCardsForWord(
            data.cards,
            wordFront,
            selectedDeckId || undefined,
          ),
    [data.cards, wordFront, isKanji, isPhrase, selectedDeckId],
  )
  const wordKanjiPanel = (
    <WordKanjiPanel
      links={wordKanjiLinks}
      emptyLabel={
        wordFront.trim() ? t('kanjiLinks.noKanji') : t('kanjiLinks.empty')
      }
      onPreview={setKanjiPreview}
      onCreate={setCreateKanji}
    />
  )
  const breakdownText =
    isPhrase ? front : isWordLike && template === 'word' ? wordFront : ''
  const breakdown = usePhraseBreakdown(
    breakdownText,
    data.cards,
    defaultTranscription,
    selectedDeckId || undefined,
    Boolean(breakdownText.trim()),
    card?.id,
  )
  const usesBreakdown = isPhrase
    ? true
    : isWordLike &&
      template === 'word' &&
      breakdown.tokens.length > 1
  const breakdownPanel = usesBreakdown ? (
    <PhraseBreakdownPanel
      tokens={breakdown.tokens}
      loading={breakdown.loading}
      onPreview={setBreakdownPreview}
      onCreate={setCreateBreakdownToken}
    />
  ) : null
  const sideWordPanel = usesBreakdown
    ? breakdownPanel
    : isWordLike && template === 'word'
      ? wordKanjiPanel
      : wordKanjiLinks.length > 0
        ? wordKanjiPanel
        : null
  const [duplicateDialog, setDuplicateDialog] = useState<{
    mode: 'ask' | 'deny'
    cards: Card[]
    front: string
    keepOpen: boolean
    blockForms: boolean
    verbClass?: VerbClass
    adjectiveClass?: AdjectiveClass
  } | null>(null)
  const frontRef = useRef<HTMLInputElement>(null)
  const savePendingRef = useRef(false)
  const autoKanjiReadingsRef = useRef<{
    key: string
    readings: CardReading[]
  } | null>(null)

  useEffect(() => {
    if (isKanji || isPhrase) return
    if (skipAutoReadingRef.current) {
      skipAutoReadingRef.current = false
      return
    }
    if (card && front === formValuesForCard(card).main) return
    const cleanFront = front.trim()
    if (!cleanFront) {
      setReading('')
      return
    }
    if (defaultTranscription === 'cyrillic') {
      setReading(toCyrillic(cleanFront))
    } else {
      setReading(suggestReading(cleanFront))
    }
  }, [front, defaultTranscription, isKanji, isPhrase, card])

  useEffect(() => {
    if (card || !isKanji) return
    const kanji = front.trim()
    if (!isSingleKanji(kanji)) return
    const key = `${kanji}\u0000${defaultTranscription}`
    if (autoKanjiReadingsRef.current?.key === key) return

    const generated = kanjiReadingsForForm(kanji, defaultTranscription)
    const previous = autoKanjiReadingsRef.current
    const isBlank = readings.every(
      (item) =>
        !item.kana.trim() && !item.transcription.trim() && !item.type,
    )
    const isPreviousAuto =
      previous !== null &&
      previous.key !== key &&
      readingsSignature(readings) === readingsSignature(previous.readings)
    if (!isBlank && !isPreviousAuto) return

    if (generated.length === 0) {
      autoKanjiReadingsRef.current = { key, readings: [] }
      setReadings([emptyReading()])
      return
    }
    autoKanjiReadingsRef.current = { key, readings: generated }
    setReadings(generated)
  }, [card, isKanji, front, defaultTranscription, readings])

  useEffect(() => {
    return () => {
      suggestionRequestRef.current += 1
    }
  }, [])

  // Для уже заполненной карточки проверяем шаблон сразу, не дожидаясь
  // потери фокуса. Так сохранённая карточка с чужим шаблоном не покажет
  // ложные формы при открытии.
  useEffect(() => {
    if (!isCheckedCardTemplate(template)) return
    const value = startFront.trim()
    if (!value) return

    const request = suggestionRequestRef.current + 1
    suggestionRequestRef.current = request
    void detectTemplateCheck(value, template)
      .then((check) => {
        if (request !== suggestionRequestRef.current) return
        setTemplateCheck(check)
        if (
          check.status === 'mismatch' ||
          check.status === 'kanjiCount' ||
          check.status === 'ambiguous'
        ) {
          setBaseCandidates([])
          setKeptBase(null)
          setFormsVisible(false)
        }
      })
      .catch(() => {})
    // Только при открытии: дальше проверку запускают blur и смена шаблона.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /**
   * Проверяем слово, когда пользователь закончил ввод: на blur, а не на
   * каждый символ. Иначе «いただ» успевает превратиться в «いる».
   */
  const checkTemplate = (activeTemplate: CardTemplate = template) => {
    const mainValue = frontRef.current?.value ?? front
    const cleanFront = (
      isWordLike ? primaryWord(mainValue, kanjiForm) : mainValue
    ).trim()

    if (!cleanFront) {
      setBaseCandidates([])
      setKeptBase(null)
      setFormsVisible(false)
      setTemplateCheck(null)
      return
    }

    if (!isCheckedCardTemplate(activeTemplate)) {
      setBaseCandidates([])
      setKeptBase(null)
      setFormsVisible(false)
      setTemplateCheck(null)
      return
    }

    if (activeTemplate === 'kanji') {
      const request = suggestionRequestRef.current + 1
      suggestionRequestRef.current = request
      setBaseCandidates([])
      setKeptBase(null)
      setFormsVisible(false)
      void detectTemplateCheck(cleanFront, 'kanji')
        .then((check) => {
          if (request !== suggestionRequestRef.current) return
          setTemplateCheck(check)
        })
        .catch(() => {
          if (request === suggestionRequestRef.current) {
            setTemplateCheck(null)
          }
        })
      return
    }

    if (dismissedBaseRef.current === `${activeTemplate}\u0000${cleanFront}`) {
      setBaseCandidates([])
      setFormsVisible(true)
      setTemplateCheck(null)
      return
    }

    const request = suggestionRequestRef.current + 1
    suggestionRequestRef.current = request
    setBaseCandidates([])

    void (async () => {
      try {
        const check = await detectTemplateCheck(
          cleanFront,
          activeTemplate,
        )
        if (request !== suggestionRequestRef.current) return
        setTemplateCheck(check)
        if (
          check.status === 'mismatch' ||
          check.status === 'kanjiCount' ||
          check.status === 'ambiguous'
        ) {
          setKeptBase(null)
          setFormsVisible(false)
          return
        }

        const candidates = await findBaseFormCandidates(
          cleanFront,
          activeTemplate,
        )
        if (request !== suggestionRequestRef.current) return
        setBaseCandidateIndex(0)
        setKeptBase(null)
        setFormsVisible(candidates.length === 0)
        setBaseCandidates(candidates)
      } catch {
        if (request !== suggestionRequestRef.current) return
        setTemplateCheck(null)
        setKeptBase(null)
        setFormsVisible(true)
        setBaseCandidates([])
      }
    })()
  }

  const formNoteLabels = useMemo(
    () =>
      new Set(
        [
          ...VERB_FORMS.map((form) => t(form.labelKey)),
          ...ADJECTIVE_FORMS.map((form) => t(form.labelKey)),
          t('cardForm.keptFormVerb'),
          t('cardForm.keptFormAdjective'),
        ].map((label) => label.toLowerCase()),
      ),
    [t],
  )

  const stripFormNote = (value: string) => {
    const match = value.match(/\s*\(([^()]+)\)\s*$/)
    if (!match) return value
    if (!formNoteLabels.has(match[1].toLowerCase())) return value
    return value.slice(0, match.index ?? value.length).trimEnd()
  }

  const changeFront = (value: string) => {
    suggestionRequestRef.current += 1
    dismissedBaseRef.current = ''
    setBaseCandidates([])
    setKeptBase(null)
    setFormsVisible(false)
    setTemplateCheck(null)
    setMeaning((current) => stripFormNote(current))
    if (value !== front && observedForms.length) setObservedForms([])
    setFront(value)
    setError('')
    verbForms.setManual(false)
    adjectiveForms.setManual(false)
  }

  const changeKanjiForm = (value: string) => {
    suggestionRequestRef.current += 1
    dismissedBaseRef.current = ''
    setBaseCandidates([])
    setKeptBase(null)
    setFormsVisible(false)
    setTemplateCheck(null)
    setMeaning((current) => stripFormNote(current))
    if (value !== kanjiForm && observedForms.length) setObservedForms([])
    setKanjiForm(value)
    setError('')
    verbForms.setManual(false)
    adjectiveForms.setManual(false)
  }

  const changeReading = (value: string) => {
    setReading(value)
    verbForms.setManual(false)
    adjectiveForms.setManual(false)
  }

  const changeTemplate = (next: CardTemplate) => {
    setTemplate(next)
    setBaseCandidates([])
    setKeptBase(null)
    setFormsVisible(false)
    setTemplateCheck(null)
    dismissedBaseRef.current = ''
    const nextWordLike = isWordLikeTemplate(next)
    const nextFront = nextWordLike ? primaryWord(front, kanjiForm) : wordFront
    if (nextWordLike && !isWordLike) {
      const values = formValuesFromFront(nextFront)
      setFront(values.main)
      setKanjiForm(values.kanji)
    } else if (!nextWordLike) {
      setFront(nextFront)
      setKanjiForm('')
    }
    if (
      cardTemplateCapabilities(next).detection !== 'none' &&
      nextFront.trim()
    ) {
      checkTemplate(next)
    }
  }

  /** Оставляем введённую форму, а формы строим от выбранной базовой. */
  const keepBaseSuggestion = () => {
    const candidate = baseCandidates[baseCandidateIndex]
    if (!candidate) return
    const original = wordFront.trim()
    const matchedKey =
      template === 'verb'
        ? matchingVerbForm(
            candidate.base,
            candidate.reading
              ? toRomaji(candidate.reading).toLowerCase()
              : '',
            original,
          )
        : matchingAdjectiveForm(candidate.base, original)
    const definition =
      template === 'verb'
        ? VERB_FORMS.find((form) => form.key === matchedKey)
        : ADJECTIVE_FORMS.find((form) => form.key === matchedKey)
    const label = definition
      ? t(definition.labelKey)
      : t(
          template === 'verb'
            ? 'cardForm.keptFormVerb'
            : 'cardForm.keptFormAdjective',
        )
    const note = `(${label.charAt(0).toLowerCase()}${label.slice(1)})`
    const wasEmpty = !meaning.trim()

    setMeaning((current) => {
      if (current.includes(note)) return current
      const trimmed = current.trim()
      return trimmed ? `${trimmed} ${note}` : note
    })

    if (wasEmpty) {
      window.requestAnimationFrame(() => {
        const input = meaningRef.current
        input?.focus()
        input?.setSelectionRange(0, 0)
      })
    }

    dismissedBaseRef.current = `${template}\u0000${original}`
    setKeptBase(candidate)
    setFormsVisible(true)
    setTemplateCheck(null)
    setBaseCandidates([])
    setBaseCandidateIndex(0)
    verbForms.setManual(false)
    adjectiveForms.setManual(false)
  }

  const acceptBaseSuggestion = () => {
    const candidate = baseCandidates[baseCandidateIndex]
    if (!candidate) return
    const original = wordFront.trim()
    const base = candidate.base
    const nextReading = candidate.reading
      ? defaultTranscription === 'cyrillic'
        ? toCyrillic(candidate.reading)
        : toRomaji(candidate.reading).toLowerCase()
      : suggestReading(base)
    const matchedKey =
      template === 'verb'
        ? matchingVerbForm(base, nextReading, original)
        : matchingAdjectiveForm(base, original)
    skipAutoReadingRef.current = true
    setFront(base)
    setKanjiForm('')
    setReading(nextReading)
    setFrontMode(guessKanaMode(base, frontMode))
    setKeptBase(null)
    setFormsVisible(true)
    setTemplateCheck(null)
    setMeaning((current) => stripFormNote(current))
    verbForms.setManual(false)
    adjectiveForms.setManual(false)
    setBaseCandidates([])
    setBaseCandidateIndex(0)
    if (!matchedKey) {
      setObservedForms((current) =>
        current.includes(original) ? current : [...current, original],
      )
    }
  }

  const transcriptionFor = (kana: string) =>
    transcribeReading(kana, defaultTranscription)

  const applyReadingSuggestion = (suggestion: DictionaryReading) => {
    if (isPhrase) {
      setReading(transcriptionFor(suggestion.kana))
      setError('')
      setReadingHintsOpen(false)
      readingInputRef.current?.focus()
      return
    }
    const currentKanji =
      kanjiForm.trim() || (!isKanaOnly(front) ? front.trim() : '')
    if (currentKanji) setKanjiForm(currentKanji)
    setFront(suggestion.kana)
    setFrontMode(guessKanaMode(suggestion.kana, frontMode))
    setReading(transcriptionFor(suggestion.kana))
    setError('')
    setReadingHintsOpen(false)
    readingInputRef.current?.focus()
  }

  const updateReading = (id: string, patch: Partial<CardReading>) => {
    setReadings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  const changeReadingKana = (id: string, value: string) => {
    const kana = convertKanaInput(value, guessKanaMode(value, 'hiragana'))
    updateReading(id, {
      kana,
      transcription: transcriptionFor(kana),
      type: readingTypeFor(front.trim(), kana),
    })
  }

  const changeReadingType = (id: string, type?: KanjiReadingType) => {
    updateReading(id, { type })
  }

  const addReading = () => setReadings((prev) => [...prev, emptyReading()])
  const removeReading = (id: string) => {
    setReadingModes((current) => {
      if (!(id in current)) return current
      const next = { ...current }
      delete next[id]
      return next
    })
    setReadings((prev) =>
      prev.length > 1 ? prev.filter((item) => item.id !== id) : [emptyReading()],
    )
  }

  const resetRows = () => {
    autoKanjiReadingsRef.current = null
    setReadings([emptyReading()])
    setReadingModes({})
  }

  const cleanRows = () => {
    const cleanReadings = readings
      .map((item) => ({
        ...item,
        kana: finalizeKanaInput(
          item.kana,
          guessKanaMode(item.kana, 'hiragana'),
        ).trim(),
        transcription: item.transcription.trim(),
      }))
      .filter((item) => item.kana || item.transcription)
    return { cleanReadings }
  }

  const commit = (
    cleanFront: string,
    keepOpen: boolean,
    blocked = false,
    verbClassOverride?: VerbClass,
    adjectiveClassOverride?: AdjectiveClass,
  ) => {
    const cleanReading = reading.trim()
    const { cleanReadings } = cleanRows()
    const maxOrder = data.cards.reduce(
      (max, item) =>
        item.deckId === selectedDeckId ? Math.max(max, item.order) : max,
      0,
    )
    const frontChanged = Boolean(card && cleanFront !== card.front)
    const localizedMeaning = card ? cardMeaning(card, t) : ''
    const nextMeaning =
      card && !frontChanged && !card.meaning.trim() && meaning.trim() === localizedMeaning
        ? ''
        : meaning.trim()
    const savedReadings = isKanji ? cleanReadings : (card?.readings ?? [])
    const savedForms = formsForSave(front, kanjiForm)
    const formsMismatch = blocked
    // Класс из словаря, полученный при сохранении, важнее эвристики,
    // которая могла остаться в состоянии формы до ответа словаря.
    const effectiveVerbClass = verbClassOverride ?? verbForms.cls
    const verbClassReplaced =
      verbClassOverride !== undefined && verbClassOverride !== verbForms.cls
    const generatedVerbForms =
      template === 'verb' && !formsMismatch
        ? generateVerbForms(cleanFront, effectiveVerbClass, cleanReading)
        : null
    const computedVerbOverrides =
      generatedVerbForms && !verbClassReplaced
        ? verbFormOverrides(generatedVerbForms, verbForms.values)
        : undefined
    const savedVerbClass =
      template === 'verb'
        ? formsMismatch
          ? undefined
          : effectiveVerbClass
        : card?.verbClass
    const savedVerbForms =
      template === 'verb'
        ? formsMismatch
          ? undefined
          : computedVerbOverrides &&
              Object.keys(computedVerbOverrides).length
            ? computedVerbOverrides
            : undefined
        : card?.verbForms
    const effectiveAdjectiveClass =
      adjectiveClassOverride ?? adjectiveForms.cls
    const adjectiveClassReplaced =
      adjectiveClassOverride !== undefined &&
      adjectiveClassOverride !== adjectiveForms.cls
    const generatedAdjectiveForms =
      template === 'adjective' && !formsMismatch
        ? generateAdjectiveForms(cleanFront, effectiveAdjectiveClass)
        : null
    const computedAdjectiveOverrides =
      generatedAdjectiveForms && !adjectiveClassReplaced
        ? adjectiveFormOverrides(
            generatedAdjectiveForms,
            adjectiveForms.values,
          )
        : undefined
    const savedAdjectiveClass =
      template === 'adjective'
        ? formsMismatch
          ? undefined
          : effectiveAdjectiveClass
        : card?.adjectiveClass
    const savedAdjectiveForms =
      template === 'adjective'
        ? formsMismatch
          ? undefined
          : computedAdjectiveOverrides &&
              Object.keys(computedAdjectiveOverrides).length
            ? computedAdjectiveOverrides
            : undefined
        : card?.adjectiveForms

    const phraseFields = isPhrase
      ? {
          literal: literal.trim() || undefined,
          situation: situation.trim() || undefined,
          expectedResponse: expectedResponse.trim() || undefined,
          politeness,
        }
      : null

    const createdCard: Card | null = card
      ? null
      : {
          id: uid('card'),
          deckId: selectedDeckId,
          template,
          verbClass: savedVerbClass,
          verbForms: savedVerbForms,
          adjectiveClass: savedAdjectiveClass,
          adjectiveForms: savedAdjectiveForms,
          front: cleanFront,
          kanaForm: isWordLike ? savedForms.kanaForm : undefined,
          kanjiForm: isWordLike ? savedForms.kanjiForm : undefined,
          reading: cleanReading,
          meaning: nextMeaning,
          note: note.trim(),
          ...(phraseFields ?? {}),
          observedForms: observedForms.length ? observedForms : undefined,
          mnemonic: '',
          tags,
          script: detectKanaScript(cleanFront) ?? undefined,
          readings: savedReadings,
          group: 'custom',
          order: maxOrder + 1,
          srs: freshSrs(),
          createdAt: Date.now(),
        }
    update((current) => {
      if (card) {
        return {
          ...current,
          cards: current.cards.map((item) => {
            if (item.id !== card.id) return item
            const updated: Card = {
              ...item,
              template,
              verbClass: savedVerbClass,
              verbForms: savedVerbForms,
              adjectiveClass: savedAdjectiveClass,
              adjectiveForms: savedAdjectiveForms,
              front: cleanFront,
              kanaForm: isWordLike ? savedForms.kanaForm : undefined,
              kanjiForm: isWordLike ? savedForms.kanjiForm : undefined,
              reading: cleanReading,
              meaning: nextMeaning,
              note: note.trim(),
              observedForms: observedForms.length ? observedForms : undefined,
              tags,
              script: detectKanaScript(cleanFront) ?? undefined,
              readings: savedReadings,
            }
            if (phraseFields) {
              Object.assign(updated, phraseFields)
            } else {
              delete updated.literal
              delete updated.situation
              delete updated.expectedResponse
              delete updated.politeness
            }
            return updated
          }),
        }
      }
      if (!createdCard) return current
      return {
        ...current,
        cards: [...current.cards, createdCard],
      }
    })
    trackWork()
    if (createdCard) onSaved?.(createdCard)

    if (!keepOpen) {
      onClose()
      return
    }

    setFront('')
    setKanjiForm('')
    setReading('')
    setMeaning('')
    setNote('')
    setLiteral('')
    setSituation('')
    setExpectedResponse('')
    setPoliteness('neutral')
    setError('')
    setObservedForms([])
    setBaseCandidates([])
    setBaseCandidateIndex(0)
    setKeptBase(null)
    setFormsVisible(false)
    setTemplateCheck(null)
    dismissedBaseRef.current = ''
    resetRows()
    verbForms.setManual(false)
    adjectiveForms.setManual(false)
    window.requestAnimationFrame(() => frontRef.current?.focus())
  }

  const save = async (keepOpen: boolean) => {
    const mainForm = isKanji || isPhrase
      ? front.trim()
      : finalizeKanaInput(front, frontMode).trim()
    const savedForms = formsForSave(mainForm, kanjiForm)
    const cleanFront = isWordLike ? savedForms.front : mainForm
    if (!cleanFront) {
      setError(t('cardForm.frontError'))
      frontRef.current?.focus()
      return
    }
    if (deck && isProtectedDeck(deck)) {
      setError(t('cardForm.protectedDeck'))
      return
    }
    if (!card && allowDeckChange && !selectedDeckId) {
      setError(t('cardForm.deckError'))
      return
    }
    if (requireContain && !cleanFront.includes(requireContain)) {
      setError(t('cardForm.requireContain', { value: requireContain }))
      frontRef.current?.focus()
      return
    }
    const { cleanReadings } = cleanRows()
    if (isKanji && !meaning.trim() && cleanReadings.length === 0) {
      setError(t('kanjiForm.contentError'))
      return
    }

    let blockForms = false
    let verbClassOverride: VerbClass | undefined
    let adjectiveClassOverride: AdjectiveClass | undefined
    if (isCheckedCardTemplate(template)) {
      if (template === 'kanji') {
        if (savePendingRef.current) return
        savePendingRef.current = true
        try {
          // Проверка кандзи — подсказка, а не запрет сохранения.
          setTemplateCheck(await detectTemplateCheck(cleanFront, 'kanji'))
        } finally {
          savePendingRef.current = false
        }
      } else {
        // Словарь отвечает асинхронно; двойной клик не должен создать две карточки.
        if (savePendingRef.current) return
        savePendingRef.current = true
        try {
          const check = await detectTemplateCheck(cleanFront, template)
          setTemplateCheck(check)
          blockForms =
            check.status === 'mismatch' || check.status === 'ambiguous'
          if (blockForms) {
            setBaseCandidates([])
            setKeptBase(null)
            setFormsVisible(false)
          } else if (check.status === 'ok' && check.exact && check.entry) {
            const stored =
              card && cleanFront === card.front
                ? template === 'verb'
                  ? card.verbClass
                  : card.adjectiveClass
                : undefined
            const chosen =
              template === 'verb' ? verbForms.manual : adjectiveForms.manual
            // Словарь поправляет эвристику, но не сохранённый или ручной выбор.
            if (!stored && !chosen) {
              if (template === 'verb') {
                verbClassOverride = dictionaryVerbClass(check.entry)
              } else {
                adjectiveClassOverride = dictionaryAdjectiveClass(check.entry)
              }
            }
          }
        } finally {
          savePendingRef.current = false
        }
      }
    }

    if (card) {
      commit(
        cleanFront,
        keepOpen,
        blockForms,
        verbClassOverride,
        adjectiveClassOverride,
      )
      return
    }

    const duplicates = await findDuplicateCards(data.cards, cleanFront, {
      kanaForm: isWordLike ? savedForms.kanaForm : undefined,
      kanjiForm: isWordLike ? savedForms.kanjiForm : undefined,
      meaning: meaning.trim(),
      template,
    })
    const outcome = duplicateOutcome(duplicates, data.settings.duplicateAction)
    if (outcome === 'create') {
      commit(
        cleanFront,
        keepOpen,
        blockForms,
        verbClassOverride,
        adjectiveClassOverride,
      )
      return
    }

    setDuplicateDialog({
      mode: outcome,
      cards: duplicates,
      front: cleanFront,
      keepOpen,
      blockForms,
      verbClass: verbClassOverride,
      adjectiveClass: adjectiveClassOverride,
    })
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void save(false)
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      void save(!card)
    }
  }

  const hasMismatchNotice =
    templateCheck?.status === 'kanjiCount' ||
    templateCheck?.status === 'mismatch' ||
    templateCheck?.status === 'ambiguous'
  const mismatchNotice = hasMismatchNotice ? (
    <TemplateCheckNotice check={templateCheck} onChangeTemplate={changeTemplate} />
  ) : null

  const posUnknownNotice =
    templateCheck?.status === 'unknown' ? (
      <p className="field-hint" role="status">
        {t('cardForm.posUnknown')}
      </p>
    ) : null

  const validKanji = isSingleKanji(front.trim())
  const kanjiSections = isKanji ? (
    <KanjiCardSections
      kanji={front}
      readings={readings}
      readingModes={readingModes}
      onChangeKana={changeReadingKana}
      onModeChange={(id, mode) =>
        setReadingModes((current) => ({ ...current, [id]: mode }))
      }
      onChangeType={changeReadingType}
      onAddReading={addReading}
      onRemoveReading={removeReading}
      linkedWords={linkedWords}
      validKanji={validKanji}
      onPreviewWord={setLinkedPreview}
      onAddWord={() => setAddWordOpen(true)}
    />
  ) : null

  const formsMode: 'idle' | 'notice' | 'ready' =
    mismatchNotice || baseCandidates.length
      ? 'notice'
      : formsVisible
        ? 'ready'
        : 'idle'
  const baseSuggestion =
    baseCandidates.length > 0 ? (
      <BaseFormSuggestion
        kind={template === 'verb' ? 'verb' : 'adjective'}
        candidates={baseCandidates}
        selected={baseCandidateIndex}
        onSelect={setBaseCandidateIndex}
        onAccept={acceptBaseSuggestion}
        onKeep={keepBaseSuggestion}
        transcriptionFor={transcriptionFor}
      />
    ) : null

  // У новой карточки правая колонка открыта с самого начала, чтобы форма
  // не перестраивалась, когда в ней появляется первый блок.
  const hasSidePanel =
    !card ||
    templateUsesGeneratedForms(template) ||
    isKanji ||
    Boolean(sideWordPanel)
  const formsPanel = hasSidePanel ? (
    <CardFormSidePanel
      template={template}
      wordKanjiPanel={sideWordPanel}
      formsMode={formsMode}
      front={front}
      mismatchNotice={mismatchNotice}
      baseSuggestion={baseSuggestion}
      observedForms={observedForms}
      onRemoveObserved={(value) =>
        setObservedForms((current) => current.filter((item) => item !== value))
      }
      onKeyDown={handleKeyDown}
      verbForms={verbForms}
      adjectiveForms={adjectiveForms}
      kanjiSections={kanjiSections}
    />
  ) : undefined

  const kanjiTemplateDisabled =
    !isKanjiTemplate(template) &&
    Boolean(wordFront.trim()) &&
    !isSingleKanji(wordFront)

  const templateOptions =
    allowedTemplates ??
    (cardTemplateCapabilities(template).user
      ? USER_CARD_TEMPLATES
      : CARD_TEMPLATES)
  const templateField = (
    <div className="field">
      <label htmlFor={`${idPrefix}-template`}>
        {t('cardForm.template')}
      </label>
      <Select
        id={`${idPrefix}-template`}
        value={template}
        onChange={(event) =>
          changeTemplate(event.target.value as CardTemplate)
        }
      >
        {templateOptions.map((item) => (
          <option
            key={item}
            value={item}
            disabled={item === 'kanji' && kanjiTemplateDisabled}
          >
            {cardTemplateName(t, item)}
          </option>
        ))}
      </Select>
    </div>
  )

  const previewAnswer = (
    isKanji
      ? [meaning.trim(), readings[0]?.kana.trim()]
      : [reading.trim(), meaning.trim()]
  )
    .filter(Boolean)
    .join(' · ')

  const kanaField = (
    <div className="field is-required">
      <label htmlFor={`${idPrefix}-front`}>{t('cardForm.front')}</label>
      <KanaInput
        id={`${idPrefix}-front`}
        value={front}
        onChange={changeFront}
        mode={frontMode}
        onModeChange={setFrontMode}
        maxLength={80}
        autoFocus
        inputRef={frontRef}
        onBlur={() => checkTemplate()}
        compact
      />
      {requireContain && (
        <p className="field-hint">
          {t('cardForm.requireContainHint', { value: requireContain })}
        </p>
      )}
      {posUnknownNotice}
    </div>
  )

  const kanjiField = (
    <div className="field">
      <label htmlFor={`${idPrefix}-kanji`}>{t('cardForm.kanjiForm')}</label>
      <input
        id={`${idPrefix}-kanji`}
        className="jp-input"
        value={kanjiForm}
        onChange={(event) => changeKanjiForm(event.target.value)}
        onBlur={() => checkTemplate()}
        maxLength={80}
        spellCheck={false}
      />
    </div>
  )

  const readingField = (
    <div className="field">
      <label htmlFor={`${idPrefix}-reading`}>{t('cardForm.reading')}</label>
      <div
        ref={readingHintsRef}
        className={`reading-input-wrap${
          readingSuggestions.length > 0 ? ' has-hints' : ''
        }`}
      >
        <input
          ref={readingInputRef}
          id={`${idPrefix}-reading`}
          value={reading}
          onChange={(event) => changeReading(event.target.value)}
          maxLength={120}
          spellCheck={false}
        />
        {readingSuggestions.length > 0 && (
          <>
            <button
              ref={readingHintTriggerRef}
              type="button"
              className="reading-hint-trigger"
              aria-label={t('cardForm.readingHints')}
              title={t('cardForm.readingHints')}
              aria-haspopup="dialog"
              aria-expanded={readingHintsOpen}
              aria-controls={
                readingHintsOpen ? `${idPrefix}-reading-hint` : undefined
              }
              onClick={() => setReadingHintsOpen((open) => !open)}
            >
              <Icon name="sparkles" size={20} />
            </button>
            {readingHintsOpen && (
              <div
                id={`${idPrefix}-reading-hint`}
                className="reading-hint"
                role="dialog"
                aria-label={t('cardForm.readingSuggestions')}
              >
                <div className="reading-hint-head">
                  <span className="reading-hint-label">
                    {t('cardForm.readingSuggestions')}
                  </span>
                  {readingSuggestions.some((item) => item.usuallyKana) && (
                    <span className="reading-hint-note">
                      {t('cardForm.readingUsuallyKana')}
                    </span>
                  )}
                </div>
                <div className="reading-hint-list">
                  {readingSuggestions.map((item, index) => (
                    <button
                      key={`${item.kana}-${index}`}
                      type="button"
                      className={`reading-hint-option${
                        item.common ? ' is-common' : ''
                      }`}
                      onClick={() => applyReadingSuggestion(item)}
                      aria-label={t('cardForm.readingSuggestionUse', {
                        reading: item.kana,
                      })}
                    >
                      <span className="reading-hint-kana">{item.kana}</span>
                      <span className="reading-hint-transcription">
                        {transcriptionFor(item.kana)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )

  const meaningField = (
    <div className="field">
      <label htmlFor={`${idPrefix}-meaning`}>
        {t(isPhrase ? 'phraseForm.natural' : 'cardForm.meaning')}
      </label>
      <input
        ref={meaningRef}
        id={`${idPrefix}-meaning`}
        value={meaning}
        onChange={(event) => setMeaning(event.target.value)}
        maxLength={isPhrase ? 240 : 160}
      />
    </div>
  )

  const phraseFrontField = (
    <div className="field is-required">
      <label htmlFor={`${idPrefix}-front`}>{t('phraseForm.front')}</label>
      <input
        ref={frontRef}
        id={`${idPrefix}-front`}
        className="jp-input"
        value={front}
        onChange={(event) => changeFront(event.target.value)}
        maxLength={240}
        autoFocus
        spellCheck={false}
      />
      {requireContain && (
        <p className="field-hint">
          {t('cardForm.requireContainHint', { value: requireContain })}
        </p>
      )}
    </div>
  )

  return (
    <>
      <Modal
        title={
          card
            ? t(isKanji ? 'kanjiForm.edit' : 'cardForm.edit')
            : t(isKanji ? 'kanjiForm.new' : 'cardForm.new')
        }
        subtitle={
          deck
            ? t(isKanji ? 'kanjiForm.subtitle' : 'cardForm.subtitle', {
                name: deckTitle(deck, t),
              })
            : allowDeckChange && !card
              ? '\u00A0'
              : undefined
        }
        onClose={onClose}
        wide
        side={formsPanel}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              {t('common.cancel')}
            </button>
            {!card && (
              <button
                type="button"
                className="btn btn-ghost"
                title="Ctrl+Enter"
                onClick={() => void save(true)}
              >
                {t(isKanji ? 'kanjiForm.addMore' : 'cardForm.addMore')}
              </button>
            )}
            <button
              type="submit"
              form={`${idPrefix}-form`}
              className="btn btn-primary"
            >
              {card
                ? t('common.save')
                : t(isKanji ? 'kanjiForm.add' : 'cardForm.add')}
            </button>
          </>
        }
      >
        <form
          id={`${idPrefix}-form`}
          className="form"
          onSubmit={submit}
          onKeyDown={handleKeyDown}
        >
          <div className="card-preview">
            {isPhrase ? (
              <div className="card-preview-phrase">{front.trim()}</div>
            ) : (
              <FitText
                className="card-preview-jp"
                text={wordFront.trim()}
                maxFontSize={56}
                minFontSize={14}
              />
            )}
            <span className="card-preview-answer">
              {previewAnswer || t('cardForm.previewPlaceholder')}
            </span>
          </div>

          {allowDeckChange && !card ? (
            <div className="form-row">
              <div className="field is-required">
                <label htmlFor={`${idPrefix}-deck`}>
                  {t('cardForm.deck')}
                </label>
                <Select
                  id={`${idPrefix}-deck`}
                  value={selectedDeckId}
                  onChange={(event) => {
                    setSelectedDeckId(event.target.value)
                    setError('')
                  }}
                >
                  <option value="" disabled>
                    {t('cardForm.deckPlaceholder')}
                  </option>
                  {data.decks
                    .filter(
                      (item) =>
                        !isProtectedDeck(item) &&
                        (!deckTemplates ||
                          deckTemplates.includes(item.defaultTemplate)),
                    )
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {deckTitle(item, t)}
                      </option>
                    ))}
                </Select>
                <p className="field-hint">{t('cardForm.deckHint')}</p>
              </div>
              {templateField}
            </div>
          ) : (
            templateField
          )}

          {isPhrase ? (
            <>
              {phraseFrontField}
              {readingField}
              <div className="form-row">
                {meaningField}
                <div className="field">
                  <label htmlFor={`${idPrefix}-literal`}>
                    {t('phraseForm.literal')}
                  </label>
                  <input
                    id={`${idPrefix}-literal`}
                    value={literal}
                    onChange={(event) => setLiteral(event.target.value)}
                    maxLength={240}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="field">
                  <label htmlFor={`${idPrefix}-politeness`}>
                    {t('phraseForm.politeness')}
                  </label>
                  <Select
                    id={`${idPrefix}-politeness`}
                    value={politeness}
                    onChange={(event) =>
                      setPoliteness(event.target.value as PhrasePoliteness)
                    }
                  >
                    {PHRASE_POLITENESS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.labelKey)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="field">
                  <label htmlFor={`${idPrefix}-situation`}>
                    {t('phraseForm.situation')}
                  </label>
                  <input
                    id={`${idPrefix}-situation`}
                    value={situation}
                    onChange={(event) => setSituation(event.target.value)}
                    maxLength={240}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor={`${idPrefix}-expected-response`}>
                  {t('phraseForm.expectedResponse')}
                </label>
                <input
                  id={`${idPrefix}-expected-response`}
                  value={expectedResponse}
                  onChange={(event) => setExpectedResponse(event.target.value)}
                  maxLength={240}
                />
              </div>
            </>
          ) : isKanji ? (
            <div className="form-row form-row--kanji">
              <div className="field is-required">
                <label htmlFor={`${idPrefix}-front`}>
                  {t('kanjiForm.kanji')}
                </label>
                <input
                  ref={frontRef}
                  id={`${idPrefix}-front`}
                  className="jp-input kanji-input"
                  value={front}
                  onChange={(event) => changeFront(event.target.value)}
                  onBlur={() => checkTemplate()}
                  maxLength={40}
                  autoFocus
                  spellCheck={false}
                />
              </div>
              <div className="field">
                <label htmlFor={`${idPrefix}-meaning`}>
                  {t('kanjiForm.meaning')}
                </label>
                <input
                  id={`${idPrefix}-meaning`}
                  value={meaning}
                  onChange={(event) => setMeaning(event.target.value)}
                  maxLength={160}
                />
              </div>
            </div>
          ) : (
            <>
              {isWordLike ? (
                <div className="form-row">
                  {kanaField}
                  {kanjiField}
                </div>
              ) : (
                kanaField
              )}
              {readingField}
              {meaningField}
            </>
          )}

          <div className="field">
            <label htmlFor={`${idPrefix}-note`}>{t('cardForm.note')}</label>
            <textarea
              id={`${idPrefix}-note`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              maxLength={400}
            />
          </div>

          <TagInput
            id={`${idPrefix}-tag-input`}
            label={t('cardForm.tags')}
            tags={tags}
            suggestions={deckTags}
            onChange={setTags}
            placeholder={t('cardForm.tagPlaceholder')}
            removeTitle={(tag) => t('cardForm.tagRemoveTitle', { tag })}
            removeAria={(tag) => t('cardForm.tagRemoveAria', { tag })}
          />

          {!card && <p className="form-hint">{t('cardForm.ctrlEnter')}</p>}

          {error && <p className="form-error">{error}</p>}
        </form>
      </Modal>

      {duplicateDialog?.mode === 'ask' && (
        <DuplicateCardsDialog
          cards={duplicateDialog.cards}
          onIgnore={() => {
            const pending = duplicateDialog
            if (!pending) return
            setDuplicateDialog(null)
            commit(
              pending.front,
              pending.keepOpen,
              pending.blockForms,
              pending.verbClass,
              pending.adjectiveClass,
            )
          }}
          onCancel={() => setDuplicateDialog(null)}
        />
      )}
      {duplicateDialog?.mode === 'deny' && (
        <DuplicateDenyDialog onClose={() => setDuplicateDialog(null)} />
      )}
      {linkedPreview && (
        <CardPreview
          card={linkedPreview}
          deck={data.decks.find(
            (item) => item.id === linkedPreview.deckId,
          )}
          onClose={() => setLinkedPreview(null)}
        />
      )}
      {breakdownPreview && (
        <CardPreview
          card={breakdownPreview}
          deck={data.decks.find(
            (item) => item.id === breakdownPreview.deckId,
          )}
          onClose={() => setBreakdownPreview(null)}
        />
      )}
      {createBreakdownToken && (
        <CardForm
          deckId={selectedDeckId || deckId}
          allowDeckChange
          initialDeckId={
            createBreakdownToken.template === 'kanji'
              ? undefined
              : selectedDeckId || deckId
          }
          deckTemplates={
            createBreakdownToken.template === 'kanji' ? ['kanji'] : undefined
          }
          initialTemplate={createBreakdownToken.template}
          initialFront={createBreakdownToken.front}
          initialKanaForm={createBreakdownToken.kanaForm}
          initialReading={createBreakdownToken.reading}
          initialReadings={createBreakdownToken.readings}
          allowedTemplates={
            createBreakdownToken.template === 'kanji'
              ? ['kanji']
              : WORD_LIKE_USER_TEMPLATES
          }
          idPrefix="create-breakdown-token"
          onClose={() => setCreateBreakdownToken(null)}
        />
      )}
      {addWordOpen && (
        <CardForm
          deckId={deckId}
          allowDeckChange
          initialTemplate="word"
          initialFront={wordFront.trim()}
          requireContain={wordFront.trim()}
          allowedTemplates={WORD_LIKE_USER_TEMPLATES}
          idPrefix="add-word"
          onClose={() => setAddWordOpen(false)}
        />
      )}
      {kanjiPreview && (
        <CardPreview
          card={kanjiPreview}
          deck={data.decks.find(
            (item) => item.id === kanjiPreview.deckId,
          )}
          onClose={() => setKanjiPreview(null)}
        />
      )}
      {createKanji && (
        <CardForm
          deckId={deckId}
          allowDeckChange
          deckTemplates={['kanji']}
          initialTemplate="kanji"
          initialFront={createKanji}
          allowedTemplates={['kanji']}
          idPrefix="create-kanji"
          onClose={() => setCreateKanji(null)}
        />
      )}
    </>
  )
}
