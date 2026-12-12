import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import type {
  AdjectiveClass,
  AdjectiveFormKey,
  Card,
  CardReading,
  CardTemplate,
  VerbClass,
  VerbFormKey,
} from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { cardMeaning, deckTitle } from '../lib/content'
import { CARD_TEMPLATES, USER_CARD_TEMPLATES, cardTemplateName } from '../lib/card-templates'
import { linkedWordsForKanji, kanjiCardsForWord } from '../lib/card-links'
import {
  formValuesForCard,
  formValuesFromFront,
  formsForSave,
  primaryWord,
} from '../lib/card-forms'
import {
  VERB_CLASSES,
  VERB_CLASS_LABEL_KEYS,
  VERB_FORMS,
  detectVerbClass,
  generateVerbForms,
  verbFormOverrides,
} from '../lib/verb-forms'
import {
  ADJECTIVE_CLASSES,
  ADJECTIVE_CLASS_LABEL_KEYS,
  ADJECTIVE_FORMS,
  adjectiveFormDefs,
  adjectiveFormOverrides,
  detectAdjectiveClass,
  generateAdjectiveForms,
} from '../lib/adjective-forms'
import { freshSrs } from '../lib/srs'
import { detectKanaScript } from '../lib/kana-script'
import { isSingleKanji } from '../lib/card-text'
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
import { FormsPanel } from './FormsPanel'
import { CardSidePanel } from './CardSidePanel'
import { CardPreview } from './CardPreview'
import { WordKanjiPanel } from './WordKanjiPanel'
import { useGeneratedForms } from './useGeneratedForms'
import { Modal } from './Modal'

interface CardFormProps {
  deckId: string
  card?: Card | null
  initialFront?: string
  initialNote?: string
  /** Шаблон новой карточки. Для существующей берётся из card. */
  initialTemplate?: CardTemplate
  /** Разрешить выбрать колоду для новой карточки. */
  allowDeckChange?: boolean
  /** Колода по умолчанию, если разрешён выбор. */
  initialDeckId?: string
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

/** Общая форма карточки: поля зависят от выбранного шаблона. */
export function CardForm({
  deckId,
  card,
  initialFront,
  initialNote,
  initialTemplate,
  allowDeckChange = false,
  initialDeckId,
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
  const startValues = card ? formValuesForCard(card) : formValuesFromFront(startFront)
  const rawStartTemplate =
    card?.template ?? initialTemplate ?? deck?.defaultTemplate ?? 'word'
  const [template, setTemplate] = useState<CardTemplate>(
    !card && rawStartTemplate === 'kana' ? 'word' : rawStartTemplate,
  )
  const isKanji = template === 'kanji'
  const isWordLike =
    template === 'word' || template === 'verb' || template === 'adjective'
  const [front, setFront] = useState(startValues.main)
  const [kanjiForm, setKanjiForm] = useState(startValues.kanji)
  const [reading, setReading] = useState(card?.reading ?? '')
  const [meaning, setMeaning] = useState(() => (card ? cardMeaning(card, t) : ''))
  const [note, setNote] = useState(card?.note ?? initialNote ?? '')
  const [jlpt, setJlpt] = useState(card?.jlpt ?? 0)
  const [frequency, setFrequency] = useState(
    card?.frequency ? String(card.frequency) : '',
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
  const skipAutoReadingRef = useRef(false)
  const meaningRef = useRef<HTMLInputElement>(null)
  const [frontMode, setFrontMode] = useState<KanaMode>(() =>
    guessKanaMode(startFront, 'hiragana'),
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
    card?.readings.length ? card.readings : [emptyReading()],
  )
  const [readingModes, setReadingModes] = useState<Record<string, KanaMode>>({})
  const [linkedPreview, setLinkedPreview] = useState<Card | null>(null)
  const [addWordOpen, setAddWordOpen] = useState(false)
  const [kanjiPreview, setKanjiPreview] = useState<Card | null>(null)
  const [createKanji, setCreateKanji] = useState<string | null>(null)
  const [error, setError] = useState('')
  const linkedWords = useMemo(
    () => (isKanji ? linkedWordsForKanji(data.cards, front) : []),
    [data.cards, front, isKanji],
  )
  const wordKanjiLinks = useMemo(
    () =>
      isKanji
        ? []
        : kanjiCardsForWord(
            data.cards,
            wordFront,
            selectedDeckId || undefined,
          ),
    [data.cards, wordFront, isKanji, selectedDeckId],
  )
  const wordKanjiPanel = (
    <WordKanjiPanel
      links={wordKanjiLinks}
      onPreview={setKanjiPreview}
      onCreate={setCreateKanji}
    />
  )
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

  useEffect(() => {
    if (isKanji) return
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
  }, [front, defaultTranscription, isKanji, card])

  useEffect(() => {
    return () => {
      suggestionRequestRef.current += 1
    }
  }, [])

  // Для уже заполненной карточки проверяем шаблон сразу, не дожидаясь
  // потери фокуса. Так сохранённая карточка с чужим шаблоном не покажет
  // ложные формы при открытии.
  useEffect(() => {
    if (template === 'kana' || template === 'word') return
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

    if (activeTemplate !== 'verb' && activeTemplate !== 'adjective') {
      setBaseCandidates([])
      setKeptBase(null)
      setFormsVisible(false)
      setTemplateCheck(null)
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
    const nextWordLike =
      next === 'word' || next === 'verb' || next === 'adjective'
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
      (next === 'verb' || next === 'adjective' || next === 'kanji') &&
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
    defaultTranscription === 'cyrillic'
      ? toCyrillic(kana)
      : toRomaji(kana).toLowerCase()

  const updateReading = (id: string, patch: Partial<CardReading>) => {
    setReadings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  const changeReadingKana = (id: string, value: string) => {
    const kana = convertKanaInput(value, guessKanaMode(value, 'hiragana'))
    updateReading(id, { kana, transcription: transcriptionFor(kana) })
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
    const parsedFrequency = Math.round(Number(frequency))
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
          observedForms: observedForms.length ? observedForms : undefined,
          mnemonic: '',
          tags,
          script: detectKanaScript(cleanFront) ?? undefined,
          jlpt: jlpt >= 1 && jlpt <= 5 ? jlpt : undefined,
          frequency: parsedFrequency > 0 ? parsedFrequency : undefined,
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
          cards: current.cards.map((item) =>
            item.id === card.id
              ? {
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
                  jlpt: jlpt >= 1 && jlpt <= 5 ? jlpt : undefined,
                  frequency: parsedFrequency > 0 ? parsedFrequency : undefined,
                  readings: savedReadings,
                }
              : item,
          ),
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
    setJlpt(0)
    setFrequency('')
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
    const mainForm = isKanji
      ? front.trim()
      : finalizeKanaInput(front, frontMode).trim()
    const savedForms = formsForSave(mainForm, kanjiForm)
    const cleanFront = isWordLike ? savedForms.front : mainForm
    if (!cleanFront) {
      setError(t('cardForm.frontError'))
      frontRef.current?.focus()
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
    if (template === 'verb' || template === 'adjective') {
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
    } else if (template === 'kanji') {
      if (savePendingRef.current) return
      savePendingRef.current = true
      try {
        // Проверка кандзи — подсказка, а не запрет сохранения.
        setTemplateCheck(await detectTemplateCheck(cleanFront, 'kanji'))
      } finally {
        savePendingRef.current = false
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

    const duplicates = findDuplicateCards(data.cards, cleanFront, {
      kanaForm: isWordLike ? savedForms.kanaForm : undefined,
      kanjiForm: isWordLike ? savedForms.kanjiForm : undefined,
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

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      void save(!card)
    }
  }

  const mismatchNotice =
    templateCheck?.status === 'kanjiCount' ? (
      <div
        className="base-suggestion base-suggestion--warning"
        role="status"
        aria-live="polite"
      >
        <div className="base-suggestion-head">
          <Icon name="alert" size={14} />
          <strong>{t('cardForm.templateMismatch')}</strong>
        </div>
        <p className="base-suggestion-body">
          {t('cardForm.kanjiMismatchBody', {
            template: cardTemplateName(t, templateCheck.suggested),
          })}
        </p>
        <div className="base-suggestion-actions">
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={() => changeTemplate(templateCheck.suggested)}
          >
            {t('cardForm.templateMismatchAction', {
              template: cardTemplateName(t, templateCheck.suggested),
            })}
          </button>
        </div>
      </div>
    ) : templateCheck?.status === 'mismatch' ? (
      <div
        className="base-suggestion base-suggestion--warning"
        role="status"
        aria-live="polite"
      >
        <div className="base-suggestion-head">
          <Icon name="alert" size={14} />
          <strong>{t('cardForm.templateMismatch')}</strong>
        </div>
        <p className="base-suggestion-body">
          {t('cardForm.templateMismatchBody', {
            pos: t(`pos.${templateCheck.kind}`),
            template: cardTemplateName(t, templateCheck.suggested),
          })}
        </p>
        <div className="base-suggestion-actions">
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={() => changeTemplate(templateCheck.suggested)}
          >
            {t('cardForm.templateMismatchAction', {
              template: cardTemplateName(t, templateCheck.suggested),
            })}
          </button>
        </div>
        <p className="field-hint">{t('cardForm.templateMismatchHint')}</p>
      </div>
    ) : templateCheck?.status === 'ambiguous' ? (
      <div
        className="base-suggestion base-suggestion--warning"
        role="status"
        aria-live="polite"
      >
        <div className="base-suggestion-head">
          <Icon name="alert" size={14} />
          <strong>{t('cardForm.templateAmbiguous')}</strong>
        </div>
        <p className="base-suggestion-body">
          {t('cardForm.templateAmbiguousBody', {
            list: templateCheck.kinds
              .map((kind) => t(`pos.${kind}`))
              .join(', '),
          })}
        </p>
      </div>
    ) : null

  const posUnknownNotice =
    templateCheck?.status === 'unknown' ? (
      <p className="field-hint" role="status">
        {t('cardForm.posUnknown')}
      </p>
    ) : null

  const validKanji = isSingleKanji(front.trim())
  const kanjiSections = isKanji ? (
    <>
      <section className="kanji-block">
        <div className="kanji-block-head">
          <div>
            <h3>{t('kanjiForm.readings')}</h3>
            <p className="field-hint">{t('kanjiForm.readingsHint')}</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={addReading}
          >
            <Icon name="plus" size={14} />
            {t('common.add')}
          </button>
        </div>
        {readings.map((item, index) => (
          <div className="kanji-row" key={item.id}>
            <KanaInput
              id={`reading-kana-${item.id}`}
              value={item.kana}
              onChange={(value) => changeReadingKana(item.id, value)}
              mode={
                readingModes[item.id] ??
                guessKanaMode(item.kana, 'hiragana')
              }
              onModeChange={(mode) =>
                setReadingModes((current) => ({
                  ...current,
                  [item.id]: mode,
                }))
              }
              placeholder={index === 0 ? 'みず' : 'すい'}
              maxLength={60}
              ariaLabel={t('kanjiForm.readingKanaAria')}
              compact
            />
            <button
              type="button"
              className="icon-btn danger kanji-remove"
              onClick={() => removeReading(item.id)}
              title={t('kanjiForm.removeReading')}
              aria-label={t('kanjiForm.removeReading')}
            >
              <Icon name="x" size={16} />
            </button>
          </div>
        ))}
      </section>

      <section className="kanji-block">
        <div className="kanji-block-head">
          <div>
            <h3>{t('kanjiForm.words')}</h3>
            <p className="field-hint">{t('kanjiForm.wordsHint')}</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => setAddWordOpen(true)}
            disabled={!validKanji}
          >
            <Icon name="plus" size={14} />
            {t('kanjiForm.addWord')}
          </button>
        </div>
        {linkedWords.length > 0 ? (
          <div className="kanji-word-list">
            {linkedWords.map((item) => {
              const meaning = cardMeaning(item, t)
              return (
                <button
                  type="button"
                  className="kanji-word"
                  key={item.id}
                  onClick={() => setLinkedPreview(item)}
                >
                  <span className="kanji-word-head">
                    <span className="kanji-word-front">{item.front}</span>
                    <span className="kanji-word-template">
                      {cardTemplateName(t, item.template)}
                    </span>
                  </span>
                  {item.reading && (
                    <span className="kanji-word-reading">{item.reading}</span>
                  )}
                  {meaning && (
                    <span className="kanji-word-meaning">{meaning}</span>
                  )}
                </button>
              )
            })}
          </div>
        ) : (
          <p className="empty-note">
            {validKanji ? t('kanjiForm.noWords') : t('kanjiForm.noKanji')}
          </p>
        )}
      </section>
    </>
  ) : null

  const formsMode: 'idle' | 'notice' | 'ready' =
    mismatchNotice || baseCandidates.length
      ? 'notice'
      : formsVisible
        ? 'ready'
        : 'idle'
  const baseSuggestion =
    baseCandidates.length > 0 ? (
      <div className="base-suggestion" role="status" aria-live="polite">
        <div className="base-suggestion-head">
          <Icon name="sparkles" size={14} />
          <strong>
            {t(
              template === 'verb'
                ? 'cardForm.baseSuggestionVerb'
                : 'cardForm.baseSuggestionAdjective',
            )}
          </strong>
        </div>

        {baseCandidates.length > 1 ? (
          <div
            className="base-suggestion-options"
            role="radiogroup"
            aria-label={t('cardForm.baseChoose')}
          >
            {baseCandidates.map((candidate, index) => (
              <label
                key={candidate.base}
                className={`base-suggestion-option${
                  index === baseCandidateIndex ? ' is-selected' : ''
                }`}
                onClick={() => setBaseCandidateIndex(index)}
              >
                <input
                  type="radio"
                  name="base-form-suggestion"
                  checked={index === baseCandidateIndex}
                  onChange={() => setBaseCandidateIndex(index)}
                />
                <span>{candidate.base}</span>
                {candidate.reading && (
                  <small>{transcriptionFor(candidate.reading)}</small>
                )}
              </label>
            ))}
          </div>
        ) : (
          <div className="base-suggestion-value">
            <span>{baseCandidates[0].base}</span>
            {baseCandidates[0].reading && (
              <small>{transcriptionFor(baseCandidates[0].reading)}</small>
            )}
          </div>
        )}

        <div className="base-suggestion-actions">
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={acceptBaseSuggestion}
          >
            {baseCandidates.length > 1
              ? t('cardForm.baseUseSelected')
              : t('cardForm.baseUse', { base: baseCandidates[0].base })}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={keepBaseSuggestion}
          >
            {t('cardForm.baseKeep')}
          </button>
        </div>
        <p className="field-hint">{t('cardForm.baseHint')}</p>
      </div>
    ) : null
  const formsPanel =
    template === 'verb' ? (
      <div className="side-stack">
        {wordKanjiPanel}
        <FormsPanel
          title={t('verbForm.title')}
          hint={formsMode === 'ready' ? t('verbForm.hint') : ''}
          resetLabel={t('verbForm.reset')}
          canReset={formsMode === 'ready' && Boolean(front.trim())}
          onReset={verbForms.reset}
          classFieldId="verb-class"
          classLabel={t('verbForm.class')}
          classHint={t('verbForm.classHint')}
          classValue={verbForms.cls}
          classOptions={VERB_CLASSES.map((item) => ({
            value: item,
            label: t(VERB_CLASS_LABEL_KEYS[item]),
          }))}
          onClassChange={(value) => verbForms.changeClass(value as VerbClass)}
          emptyLabel={front.trim() ? '' : t('verbForm.empty')}
          fieldIdPrefix="verb-form"
          fields={
            formsMode === 'ready' && front.trim()
              ? VERB_FORMS.filter(
                  (form) =>
                    verbForms.values.dictionary.trim() !== front.trim() ||
                    form.key !== 'dictionary',
                ).map((form) => ({
                  key: form.key,
                  label: t(form.labelKey),
                  value: verbForms.values[form.key],
                }))
              : []
          }
          onFieldChange={(key, value) =>
            verbForms.changeValue(key as VerbFormKey, value)
          }
          mode={formsMode}
          notice={mismatchNotice ?? baseSuggestion}
          observedForms={observedForms}
          observedTitle={t('cardForm.observedForms')}
          onRemoveObserved={(value) =>
            setObservedForms((current) => current.filter((item) => item !== value))
          }
          removeObservedTitle={(value) =>
            t('cardForm.observedFormRemove', { form: value })
          }
          onKeyDown={handleKeyDown}
        />
      </div>
    ) : template === 'adjective' ? (
      <div className="side-stack">
        {wordKanjiPanel}
        <FormsPanel
          title={t('adjectiveForm.title')}
          hint={formsMode === 'ready' ? t('adjectiveForm.hint') : ''}
          resetLabel={t('adjectiveForm.reset')}
          canReset={formsMode === 'ready' && Boolean(front.trim())}
          onReset={adjectiveForms.reset}
          classFieldId="adjective-class"
          classLabel={t('adjectiveForm.class')}
          classHint={t('adjectiveForm.classHint')}
          classValue={adjectiveForms.cls}
          classOptions={ADJECTIVE_CLASSES.map((item) => ({
            value: item,
            label: t(ADJECTIVE_CLASS_LABEL_KEYS[item]),
          }))}
          onClassChange={(value) =>
            adjectiveForms.changeClass(value as AdjectiveClass)
          }
          emptyLabel={front.trim() ? '' : t('adjectiveForm.empty')}
          fieldIdPrefix="adjective-form"
          fields={
            formsMode === 'ready' && front.trim()
              ? [
                  ...(adjectiveForms.values.dictionary.trim() !== front.trim()
                    ? ADJECTIVE_FORMS.filter(
                        (form) => form.key === 'dictionary',
                      )
                    : []),
                  ...adjectiveFormDefs(adjectiveForms.cls),
                ].map((form) => ({
                  key: form.key,
                  label: t(form.labelKey),
                  value: adjectiveForms.values[form.key],
                }))
              : []
          }
          onFieldChange={(key, value) =>
            adjectiveForms.changeValue(key as AdjectiveFormKey, value)
          }
          mode={formsMode}
          notice={mismatchNotice ?? baseSuggestion}
          observedForms={observedForms}
          observedTitle={t('cardForm.observedForms')}
          onRemoveObserved={(value) =>
            setObservedForms((current) => current.filter((item) => item !== value))
          }
          removeObservedTitle={(value) =>
            t('cardForm.observedFormRemove', { form: value })
          }
          onKeyDown={handleKeyDown}
        />
      </div>
    ) : template === 'kanji' ? (
      <CardSidePanel
        title={t('kanjiForm.sideTitle')}
        notice={mismatchNotice}
      >
        {kanjiSections}
      </CardSidePanel>
    ) : wordKanjiLinks.length > 0 ? (
      wordKanjiPanel
    ) : undefined

  const kanjiTemplateDisabled =
    template !== 'kanji' &&
    Boolean(wordFront.trim()) &&
    !isSingleKanji(wordFront)

  const templateOptions =
    allowedTemplates ??
    (template === 'kana' ? CARD_TEMPLATES : USER_CARD_TEMPLATES)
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
            <FitText
              className="card-preview-jp"
              text={wordFront.trim() || (isKanji ? '水' : 'あ')}
              maxFontSize={56}
              minFontSize={14}
            />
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
                  {data.decks.map((item) => (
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

          <div className={`form-row${isKanji ? ' form-row--kanji' : ''}`}>
            <div className="field is-required">
              <label htmlFor={`${idPrefix}-front`}>
                {t(isKanji ? 'kanjiForm.kanji' : 'cardForm.front')}
              </label>
              {isKanji ? (
                <input
                  ref={frontRef}
                  id={`${idPrefix}-front`}
                  className="jp-input kanji-input"
                  value={front}
                  onChange={(event) => changeFront(event.target.value)}
                  onBlur={() => checkTemplate()}
                  placeholder="水"
                  maxLength={40}
                  autoFocus
                  spellCheck={false}
                />
              ) : (
                <KanaInput
                  id={`${idPrefix}-front`}
                  value={front}
                  onChange={changeFront}
                  mode={frontMode}
                  onModeChange={setFrontMode}
                  placeholder={t('cardForm.frontPlaceholder')}
                  maxLength={80}
                  autoFocus
                  inputRef={frontRef}
                  onBlur={() => checkTemplate()}
                />
              )}
              {requireContain && (
                <p className="field-hint">
                  {t('cardForm.requireContainHint', {
                    value: requireContain,
                  })}
                </p>
              )}
              {posUnknownNotice}
            </div>
            {!isKanji && (
              <div className="field">
                <label htmlFor={`${idPrefix}-reading`}>
                  {t('cardForm.reading')}
                </label>
                <input
                  id={`${idPrefix}-reading`}
                  value={reading}
                  onChange={(event) => changeReading(event.target.value)}
                  placeholder={
                    defaultTranscription === 'cyrillic'
                      ? t('cardForm.readingPlaceholderCyrillic')
                      : t('cardForm.readingPlaceholderRomaji')
                  }
                  maxLength={120}
                  spellCheck={false}
                />
              </div>
            )}
            {isKanji && (
              <div className="field">
                <label htmlFor={`${idPrefix}-meaning`}>
                  {t('kanjiForm.meaning')}
                </label>
                <input
                  id={`${idPrefix}-meaning`}
                  value={meaning}
                  onChange={(event) => setMeaning(event.target.value)}
                  placeholder={t('kanjiForm.meaningPlaceholder')}
                  maxLength={160}
                />
              </div>
            )}
          </div>

          {isWordLike && (
            <div className="field">
              <label htmlFor={`${idPrefix}-kanji`}>
                {t('cardForm.kanjiForm')}
              </label>
              <input
                id={`${idPrefix}-kanji`}
                className="jp-input"
                value={kanjiForm}
                onChange={(event) => changeKanjiForm(event.target.value)}
                onBlur={() => checkTemplate()}
                placeholder={t('cardForm.kanjiFormPlaceholder')}
                maxLength={80}
                spellCheck={false}
              />
              <p className="field-hint">{t('cardForm.kanjiFormHint')}</p>
            </div>
          )}

          {!isKanji && (
            <div className="field">
              <label htmlFor={`${idPrefix}-meaning`}>{t('cardForm.meaning')}</label>
              <input
                ref={meaningRef}
                id={`${idPrefix}-meaning`}
                value={meaning}
                onChange={(event) => setMeaning(event.target.value)}
                placeholder={t('cardForm.meaningPlaceholder')}
                maxLength={160}
              />
            </div>
          )}

          <div className="form-row">
            <div className="field">
              <label htmlFor={`${idPrefix}-jlpt`}>
                {t('cardForm.jlpt')}
              </label>
              <Select
                id={`${idPrefix}-jlpt`}
                value={jlpt}
                onChange={(event) => setJlpt(Number(event.target.value))}
              >
                <option value={0}>{t('cardForm.jlptNone')}</option>
                <option value={5}>N5</option>
                <option value={4}>N4</option>
                <option value={3}>N3</option>
                <option value={2}>N2</option>
                <option value={1}>N1</option>
              </Select>
            </div>
            <div className="field">
              <label htmlFor={`${idPrefix}-frequency`}>
                {t('cardForm.frequency')}
              </label>
              <input
                id={`${idPrefix}-frequency`}
                type="number"
                min={1}
                value={frequency}
                onChange={(event) => setFrequency(event.target.value)}
                placeholder={t('cardForm.frequencyPlaceholder')}
              />
              <p className="field-hint">{t('cardForm.frequencyHint')}</p>
            </div>
          </div>

          <div className="field">
            <label htmlFor={`${idPrefix}-note`}>{t('cardForm.note')}</label>
            <textarea
              id={`${idPrefix}-note`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t('cardForm.notePlaceholder')}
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
      {addWordOpen && (
        <CardForm
          deckId={deckId}
          allowDeckChange
          initialTemplate="word"
          initialFront={wordFront.trim()}
          requireContain={wordFront.trim()}
          allowedTemplates={['word', 'verb', 'adjective']}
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
          deckId={selectedDeckId || deckId}
          allowDeckChange
          initialDeckId={selectedDeckId || deckId}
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
