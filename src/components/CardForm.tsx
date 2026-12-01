import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import type {
  Card,
  CardExample,
  CardReading,
  CardTemplate,
  VerbClass,
  VerbFormKey,
} from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { cardExampleTranslation, cardMeaning, deckTitle } from '../lib/content'
import {
  CARD_TEMPLATES,
  cardTemplateDescription,
  cardTemplateName,
} from '../lib/card-templates'
import {
  VERB_CLASSES,
  VERB_CLASS_LABEL_KEYS,
  VERB_FORMS,
  detectVerbClass,
  generateVerbForms,
  verbFormOverrides,
} from '../lib/verb-forms'
import { freshSrs } from '../lib/srs'
import { detectKanaScript } from '../lib/kana-script'
import { guessKanaMode, suggestReading, type KanaMode } from '../lib/romaji'
import { convertKanaInput, finalizeKanaInput } from '../lib/cyrillic-input'
import { toCyrillic } from '../lib/cyrillic'
import { findDuplicateCards, duplicateOutcome } from '../lib/duplicates'
import { uid } from '../lib/utils'
import { toRomaji } from 'wanakana'
import { FitText } from './FitText'
import { Icon } from './Icon'
import { KanaInput } from './KanaInput'
import { Select } from './Select'
import { TagInput } from './TagInput'
import { DuplicateCardsDialog, DuplicateDenyDialog } from './DuplicateCardsDialog'
import { Modal } from './Modal'

interface CardFormProps {
  deckId: string
  card?: Card | null
  initialFront?: string
  initialNote?: string
  /** Шаблон новой карточки. Для существующей берётся из card. */
  initialTemplate?: CardTemplate
  onSaved?: (card: Card) => void
  onClose: () => void
}

function emptyReading(): CardReading {
  return { id: uid('reading'), kana: '', transcription: '' }
}

function emptyExample(): CardExample {
  return { id: uid('example'), text: '', transcription: '', translation: '' }
}

/** Общая форма карточки: поля зависят от выбранного шаблона. */
export function CardForm({
  deckId,
  card,
  initialFront,
  initialNote,
  initialTemplate,
  onSaved,
  onClose,
}: CardFormProps) {
  const { data, update, trackWork } = useStore()
  const { t } = useI18n()
  const deck = data.decks.find((item) => item.id === deckId)
  const defaultTranscription: 'romaji' | 'cyrillic' = data.settings.defaultTranscription
  const deckTags = useMemo(() => {
    const set = new Set<string>()
    data.cards
      .filter((item) => item.deckId === deckId)
      .forEach((item) => item.tags.forEach((tag) => set.add(tag)))
    return [...set].sort()
  }, [data.cards, deckId])

  const startFront = card?.front ?? initialFront ?? ''
  const [template, setTemplate] = useState<CardTemplate>(
    card?.template ?? initialTemplate ?? deck?.defaultTemplate ?? 'word',
  )
  const isKanji = template === 'kanji'
  const [front, setFront] = useState(startFront)
  const [reading, setReading] = useState(card?.reading ?? '')
  const [meaning, setMeaning] = useState(() => (card ? cardMeaning(card, t) : ''))
  const [note, setNote] = useState(card?.note ?? initialNote ?? '')
  const [jlpt, setJlpt] = useState(card?.jlpt ?? 0)
  const [frequency, setFrequency] = useState(
    card?.frequency ? String(card.frequency) : '',
  )
  const [tags, setTags] = useState<string[]>(card?.tags ?? [])
  const [frontMode, setFrontMode] = useState<KanaMode>(() =>
    guessKanaMode(startFront, 'hiragana'),
  )
  const initialVerbClass =
    card?.verbClass ?? detectVerbClass(startFront, card?.reading ?? '')
  const initialGenerated = generateVerbForms(
    startFront,
    initialVerbClass,
    card?.reading ?? '',
  )
  const [verbClass, setVerbClass] = useState<VerbClass>(initialVerbClass)
  const [verbValues, setVerbValues] = useState<Record<VerbFormKey, string>>({
    ...initialGenerated,
    ...(card?.verbForms ?? {}),
  })
  const [verbClassManual, setVerbClassManual] = useState(false)
  const [readings, setReadings] = useState<CardReading[]>(() =>
    card?.readings.length ? card.readings : [emptyReading()],
  )
  const [examples, setExamples] = useState<CardExample[]>(() => {
    if (!card?.examples.length) return [emptyExample()]
    return card.examples.map((item) => ({
      ...item,
      translation: cardExampleTranslation(card, item, t),
    }))
  })
  const [error, setError] = useState('')
  const [duplicateDialog, setDuplicateDialog] = useState<{
    mode: 'ask' | 'deny'
    cards: Card[]
    front: string
    keepOpen: boolean
  } | null>(null)
  const frontRef = useRef<HTMLInputElement>(null)
  const lastVerbSourceRef = useRef<string | null>(null)

  useEffect(() => {
    if (isKanji) return
    if (card && front === card.front) return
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
    if (template !== 'verb' || verbClassManual) return
    const source = `${front.trim()}\u0000${reading.trim()}`
    if (lastVerbSourceRef.current === source) return
    if (lastVerbSourceRef.current === null) {
      lastVerbSourceRef.current = source
      const sameFront = front.trim() === (card?.front ?? '').trim()
      const initialClass =
        sameFront && card?.verbClass
          ? card.verbClass
          : detectVerbClass(front, reading)
      setVerbClass(initialClass)
      const generated = generateVerbForms(front, initialClass, reading)
      const overrides = sameFront ? (card?.verbForms ?? {}) : {}
      setVerbValues({ ...generated, ...overrides })
      return
    }
    lastVerbSourceRef.current = source
    const nextClass = detectVerbClass(front, reading)
    setVerbClass(nextClass)
    setVerbValues(generateVerbForms(front, nextClass, reading))
  }, [front, reading, template, verbClassManual])

  const changeTemplate = (value: CardTemplate) => {
    setTemplate(value)
    if (value === 'verb') {
      lastVerbSourceRef.current = null
      setVerbClassManual(false)
    }
  }

  const changeFront = (value: string) => {
    setFront(value)
    setError('')
    if (template === 'verb') setVerbClassManual(false)
  }

  const changeReading = (value: string) => {
    setReading(value)
    if (template === 'verb') setVerbClassManual(false)
  }

  const changeVerbClass = (value: VerbClass) => {
    setVerbClassManual(true)
    setVerbClass(value)
    setVerbValues(generateVerbForms(front, value, reading))
  }

  const changeVerbForm = (key: VerbFormKey, value: string) => {
    setVerbValues((prev) => ({ ...prev, [key]: value }))
  }

  const resetVerbForms = () => {
    setVerbValues(generateVerbForms(front, verbClass, reading))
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

  const updateExample = (id: string, patch: Partial<CardExample>) => {
    setExamples((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  const changeExampleText = (id: string, value: string) => {
    const text = convertKanaInput(value, guessKanaMode(value, 'hiragana'))
    updateExample(id, { text })
  }

  const addReading = () => setReadings((prev) => [...prev, emptyReading()])
  const removeReading = (id: string) => {
    setReadings((prev) =>
      prev.length > 1 ? prev.filter((item) => item.id !== id) : [emptyReading()],
    )
  }

  const addExample = () => setExamples((prev) => [...prev, emptyExample()])
  const removeExample = (id: string) => {
    setExamples((prev) =>
      prev.length > 1 ? prev.filter((item) => item.id !== id) : [emptyExample()],
    )
  }

  const resetRows = () => {
    setReadings([emptyReading()])
    setExamples([emptyExample()])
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
    const cleanExamples = examples
      .map((item) => ({
        ...item,
        text: finalizeKanaInput(
          item.text,
          guessKanaMode(item.text, 'hiragana'),
        ).trim(),
        transcription: item.transcription.trim(),
        translation: item.translation.trim(),
      }))
      .filter((item) => item.text || item.transcription || item.translation)
    return { cleanReadings, cleanExamples }
  }

  const commit = (cleanFront: string, keepOpen: boolean) => {
    const cleanReading = reading.trim()
    const { cleanReadings, cleanExamples } = cleanRows()
    const parsedFrequency = Math.round(Number(frequency))
    const maxOrder = data.cards.reduce(
      (max, item) => (item.deckId === deckId ? Math.max(max, item.order) : max),
      0,
    )
    const frontChanged = Boolean(card && cleanFront !== card.front)
    const localizedMeaning = card ? cardMeaning(card, t) : ''
    const nextMeaning =
      card && !frontChanged && !card.meaning.trim() && meaning.trim() === localizedMeaning
        ? ''
        : meaning.trim()
    const nextExamples = cleanExamples.map((item) => {
      const original = card?.examples.find((example) => example.id === item.id)
      if (!card || !original) return item
      const localized = cardExampleTranslation(card, original, t)
      const exampleChanged =
        original.text.trim() !== item.text ||
        original.transcription.trim() !== item.transcription
      return {
        ...item,
        translation:
          !exampleChanged &&
          !original.translation.trim() &&
          item.translation === localized
            ? ''
            : item.translation,
      }
    })
    const savedReadings = isKanji ? cleanReadings : (card?.readings ?? [])
    const savedExamples = isKanji ? nextExamples : (card?.examples ?? [])
    const generatedVerbForms =
      template === 'verb'
        ? generateVerbForms(cleanFront, verbClass, cleanReading)
        : null
    const computedVerbOverrides = generatedVerbForms
      ? verbFormOverrides(generatedVerbForms, verbValues)
      : undefined
    const savedVerbClass = template === 'verb' ? verbClass : card?.verbClass
    const savedVerbForms =
      template === 'verb'
        ? computedVerbOverrides && Object.keys(computedVerbOverrides).length
          ? computedVerbOverrides
          : undefined
        : card?.verbForms

    const createdCard: Card | null = card
      ? null
      : {
          id: uid('card'),
          deckId,
          template,
          verbClass: savedVerbClass,
          verbForms: savedVerbForms,
          front: cleanFront,
          reading: cleanReading,
          meaning: nextMeaning,
          note: note.trim(),
          mnemonic: '',
          tags,
          script: detectKanaScript(cleanFront) ?? undefined,
          jlpt: jlpt >= 1 && jlpt <= 5 ? jlpt : undefined,
          frequency: parsedFrequency > 0 ? parsedFrequency : undefined,
          readings: savedReadings,
          examples: savedExamples,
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
                  front: cleanFront,
                  reading: cleanReading,
                  meaning: nextMeaning,
                  note: note.trim(),
                  tags,
                  script: detectKanaScript(cleanFront) ?? undefined,
                  jlpt: jlpt >= 1 && jlpt <= 5 ? jlpt : undefined,
                  frequency: parsedFrequency > 0 ? parsedFrequency : undefined,
                  readings: savedReadings,
                  examples: savedExamples,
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
    setReading('')
    setMeaning('')
    setNote('')
    setJlpt(0)
    setFrequency('')
    setError('')
    resetRows()
    setVerbValues(generateVerbForms('', verbClass, ''))
    setVerbClassManual(false)
    window.requestAnimationFrame(() => frontRef.current?.focus())
  }

  const save = (keepOpen: boolean) => {
    const cleanFront = isKanji
      ? front.trim()
      : finalizeKanaInput(front, frontMode).trim()
    if (!cleanFront) {
      setError(t('cardForm.frontError'))
      frontRef.current?.focus()
      return
    }
    const { cleanReadings } = cleanRows()
    if (isKanji && !meaning.trim() && cleanReadings.length === 0) {
      setError(t('kanjiForm.contentError'))
      return
    }

    if (card) {
      commit(cleanFront, keepOpen)
      return
    }

    const duplicates = findDuplicateCards(data.cards, cleanFront)
    const outcome = duplicateOutcome(duplicates, data.settings.duplicateAction)
    if (outcome === 'create') {
      commit(cleanFront, keepOpen)
      return
    }

    setDuplicateDialog({
      mode: outcome,
      cards: duplicates,
      front: cleanFront,
      keepOpen,
    })
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    save(false)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      save(!card)
    }
  }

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
                onClick={() => save(true)}
              >
                {t(isKanji ? 'kanjiForm.addMore' : 'cardForm.addMore')}
              </button>
            )}
            <button type="submit" form="card-form" className="btn btn-primary">
              {card
                ? t('common.save')
                : t(isKanji ? 'kanjiForm.add' : 'cardForm.add')}
            </button>
          </>
        }
      >
        <form id="card-form" className="form" onSubmit={submit} onKeyDown={handleKeyDown}>
          <div className="card-preview">
            <FitText
              className="card-preview-jp"
              text={front.trim() || (isKanji ? '水' : 'あ')}
              maxFontSize={56}
              minFontSize={14}
            />
            <span className="card-preview-answer">
              {previewAnswer || t('cardForm.previewPlaceholder')}
            </span>
          </div>

          <div className="field">
            <label htmlFor="card-template">{t('cardForm.template')}</label>
            <Select
              id="card-template"
              value={template}
              onChange={(event) =>
                changeTemplate(event.target.value as CardTemplate)
              }
            >
              {CARD_TEMPLATES.map((item) => (
                <option key={item} value={item}>
                  {cardTemplateName(t, item)}
                </option>
              ))}
            </Select>
            <p className="field-hint">{cardTemplateDescription(t, template)}</p>
            <p className="field-hint">{t('cardForm.templateHint')}</p>
          </div>

          <div className="form-row">
            <div className="field is-required">
              <label htmlFor="card-front">
                {t(isKanji ? 'kanjiForm.kanji' : 'cardForm.front')}
              </label>
              {isKanji ? (
                <input
                  ref={frontRef}
                  id="card-front"
                  className="jp-input"
                  value={front}
                  onChange={(event) => changeFront(event.target.value)}
                  placeholder="水"
                  maxLength={40}
                  autoFocus
                  spellCheck={false}
                />
              ) : (
                <KanaInput
                  id="card-front"
                  value={front}
                  onChange={changeFront}
                  mode={frontMode}
                  onModeChange={setFrontMode}
                  placeholder={t('cardForm.frontPlaceholder')}
                  maxLength={80}
                  autoFocus
                  inputRef={frontRef}
                  tip={t('cardForm.frontTip')}
                />
              )}
            </div>
            {!isKanji && (
              <div className="field">
                <label htmlFor="card-reading">{t('cardForm.reading')}</label>
                <input
                  id="card-reading"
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
                <label htmlFor="card-meaning">{t('kanjiForm.meaning')}</label>
                <input
                  id="card-meaning"
                  value={meaning}
                  onChange={(event) => setMeaning(event.target.value)}
                  placeholder={t('kanjiForm.meaningPlaceholder')}
                  maxLength={160}
                />
              </div>
            )}
          </div>

          {!isKanji && (
            <div className="field">
              <label htmlFor="card-meaning">{t('cardForm.meaning')}</label>
              <input
                id="card-meaning"
                value={meaning}
                onChange={(event) => setMeaning(event.target.value)}
                placeholder={t('cardForm.meaningPlaceholder')}
                maxLength={160}
              />
            </div>
          )}

          {template === 'verb' && (
            <section className="verb-block">
              <div className="verb-block-head">
                <div>
                  <h3>{t('verbForm.title')}</h3>
                  <p className="field-hint">{t('verbForm.hint')}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={resetVerbForms}
                  disabled={!front.trim()}
                >
                  <Icon name="rotate" size={14} />
                  {t('verbForm.reset')}
                </button>
              </div>

              <div className="verb-class-row">
                <div className="field">
                  <label htmlFor="verb-class">{t('verbForm.class')}</label>
                  <Select
                    id="verb-class"
                    value={verbClass}
                    onChange={(event) =>
                      changeVerbClass(event.target.value as VerbClass)
                    }
                  >
                    {VERB_CLASSES.map((item) => (
                      <option key={item} value={item}>
                        {t(VERB_CLASS_LABEL_KEYS[item])}
                      </option>
                    ))}
                  </Select>
                  <p className="field-hint">{t('verbForm.classHint')}</p>
                </div>
              </div>

              {front.trim() ? (
                <div className="verb-form-grid">
                  {VERB_FORMS.filter((form) => form.key !== 'dictionary').map(
                    (form) => {
                      const inputId = `verb-form-${form.key}`
                      return (
                        <div className="field" key={form.key}>
                          <label htmlFor={inputId}>{t(form.labelKey)}</label>
                          <input
                            id={inputId}
                            className="jp-input"
                            value={verbValues[form.key]}
                            onChange={(event) =>
                              changeVerbForm(form.key, event.target.value)
                            }
                            spellCheck={false}
                          />
                        </div>
                      )
                    },
                  )}
                </div>
              ) : (
                <p className="empty-note">{t('verbForm.empty')}</p>
              )}
            </section>
          )}

          <div className="form-row">
            <div className="field">
              <label htmlFor="card-jlpt">{t('cardForm.jlpt')}</label>
              <Select
                id="card-jlpt"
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
              <label htmlFor="card-frequency">{t('cardForm.frequency')}</label>
              <input
                id="card-frequency"
                type="number"
                min={1}
                value={frequency}
                onChange={(event) => setFrequency(event.target.value)}
                placeholder={t('cardForm.frequencyPlaceholder')}
              />
              <p className="field-hint">{t('cardForm.frequencyHint')}</p>
            </div>
          </div>

          {isKanji && (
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
                    <input
                      className="jp-input"
                      value={item.kana}
                      onChange={(event) =>
                        changeReadingKana(item.id, event.target.value)
                      }
                      placeholder={index === 0 ? 'みず' : 'すい'}
                      aria-label={t('kanjiForm.readingKanaAria')}
                      maxLength={60}
                      spellCheck={false}
                    />
                    <input
                      value={item.transcription}
                      onChange={(event) =>
                        updateReading(item.id, { transcription: event.target.value })
                      }
                      placeholder={
                        defaultTranscription === 'cyrillic'
                          ? t('kanjiForm.readingTranscriptionCyrillic')
                          : t('kanjiForm.readingTranscriptionRomaji')
                      }
                      aria-label={t('kanjiForm.readingTranscriptionAria')}
                      maxLength={120}
                      spellCheck={false}
                    />
                    <button
                      type="button"
                      className="icon-btn danger"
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
                    <h3>{t('kanjiForm.examples')}</h3>
                    <p className="field-hint">{t('kanjiForm.examplesHint')}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={addExample}
                  >
                    <Icon name="plus" size={14} />
                    {t('common.add')}
                  </button>
                </div>
                {examples.map((item, index) => (
                  <div className="kanji-example" key={item.id}>
                    <div className="kanji-row kanji-row--example">
                      <input
                        className="jp-input"
                        value={item.text}
                        onChange={(event) =>
                          changeExampleText(item.id, event.target.value)
                        }
                        placeholder={index === 0 ? '水を飲む' : '水が冷たい'}
                        aria-label={t('kanjiForm.exampleJpAria')}
                        maxLength={160}
                        spellCheck={false}
                      />
                      <input
                        value={item.transcription}
                        onChange={(event) =>
                          updateExample(item.id, {
                            transcription: event.target.value,
                          })
                        }
                        placeholder={
                          defaultTranscription === 'cyrillic'
                            ? t('kanjiForm.exampleTranscriptionCyrillic')
                            : t('kanjiForm.exampleTranscriptionRomaji')
                        }
                        aria-label={t('kanjiForm.exampleTranscriptionAria')}
                        maxLength={160}
                        spellCheck={false}
                      />
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => removeExample(item.id)}
                        title={t('kanjiForm.removeExample')}
                        aria-label={t('kanjiForm.removeExample')}
                      >
                        <Icon name="x" size={16} />
                      </button>
                    </div>
                    <input
                      value={item.translation}
                      onChange={(event) =>
                        updateExample(item.id, { translation: event.target.value })
                      }
                      placeholder={t('kanjiForm.exampleTranslation')}
                      aria-label={t('kanjiForm.exampleTranslationAria')}
                      maxLength={160}
                    />
                  </div>
                ))}
              </section>
            </>
          )}

          <div className="field">
            <label htmlFor="card-note">{t('cardForm.note')}</label>
            <textarea
              id="card-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t('cardForm.notePlaceholder')}
              rows={3}
              maxLength={400}
            />
          </div>

          <TagInput
            id="card-tag-input"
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
            commit(pending.front, pending.keepOpen)
          }}
          onCancel={() => setDuplicateDialog(null)}
        />
      )}
      {duplicateDialog?.mode === 'deny' && (
        <DuplicateDenyDialog onClose={() => setDuplicateDialog(null)} />
      )}
    </>
  )
}
