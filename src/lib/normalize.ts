import type {
  AdjectiveClass,
  AdjectiveFormKey,
  AppData,
  AutoBackupFrequency,
  Card,
  CardGroup,
  CardOrigin,
  CardReading,
  CustomStudyKind,
  CustomStudyOptions,
  CustomStudyOrder,
  CustomStudyStatus,
  DailyGoalType,
  DayStat,
  Deck,
  DeckOrder,
  DeckStudyMode,
  DeckStudySettings,
  FuriganaMode,
  KanaScriptFilter,
  KanjiReadingType,
  Rating,
  SessionOrder,
  Settings,
  SrsState,
  StudyMode,
  StudyScript,
  StudySet,
  StudyTotals,
  TextDocument,
  TextGloss,
  TextMark,
  TextStory,
  TextTranslation,
  Theme,
  TrashEntry,
  TtsAutoplay,
  VerbClass,
  VerbFormKey,
  WritingDifficulty,
  CardTemplate,
  PhrasePoliteness,
} from '../types'
import { freshSrs, resolveSrsSettings, STANDARD_SRS_SETTINGS } from './srs'
import { uid } from './utils'
import { detectKanaScript } from './kana-script'
import { isCardTemplate, legacyDeckTemplate } from './card-templates'
import { VERB_CLASSES, VERB_FORMS } from './verb-forms'
import { ADJECTIVE_CLASSES, ADJECTIVE_FORMS } from './adjective-forms'
import { normalizeDuplicateAction } from './duplicate-action'
import { DEFAULT_TRASH_RETENTION_DAYS, MAX_TRASH_RETENTION_DAYS, pruneTrash } from './trash'
import { createBaseSeedData, createSeedData } from '../data/seed'
import { LEGACY_N5_MEANINGS } from '../data/legacy-n5'
import { DEFAULT_LOCALE, isLocaleCode } from './i18n'
import { DATA_VERSION } from './data-version'
import {
  migrateData,
  migrateKanaCards,
  migrateKanaDecks,
  systemDeckIds,
} from './migrations'

const THEMES: Theme[] = ['light', 'dark', 'system']
const STUDY_MODES: StudyMode[] = ['reading', 'writing']
const STUDY_SCRIPTS: StudyScript[] = ['kana', 'kanji', 'both']
const FURIGANA_MODES: FuriganaMode[] = ['off', 'button', 'always']
const PHRASE_POLITENESS: PhrasePoliteness[] = ['neutral', 'polite', 'rough']
const TTS_AUTOPLAY: TtsAutoplay[] = ['off', 'reading', 'always']
const WRITING_DIFFICULTIES: WritingDifficulty[] = ['normal', 'hard']
const DAILY_GOAL_TYPES: DailyGoalType[] = ['reviews', 'minutes']
const DECK_ORDERS: DeckOrder[] = ['order', 'random']
const DECK_STUDY_MODES: DeckStudyMode[] = ['global', 'reading', 'writing']
const SESSION_ORDERS: SessionOrder[] = ['random', 'deck', 'new-first', 'reviews-first']
const CUSTOM_STUDY_STATUSES: CustomStudyStatus[] = [
  'all',
  'overdue',
  'new',
  'mistakes',
  'problems',
]
const CUSTOM_STUDY_KINDS: CustomStudyKind[] = [
  'all',
  'kana',
  'kanji',
  'word',
  'verb',
  'adjective',
  'phrase',
]
const AUTO_BACKUP_FREQUENCIES: AutoBackupFrequency[] = [
  'never',
  'on-close',
  'daily',
  'every-2-days',
  'every-3-days',
]

function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function normalizeSrs(raw: unknown): SrsState {
  if (!isObj(raw)) return freshSrs()
  const interval = clamp(num(raw.interval, 0), 0, 3650)
  const lastMistakeAt = num(raw.lastMistakeAt, 0)
  return {
    due: Math.max(0, num(raw.due, 0)),
    interval,
    ease: clamp(num(raw.ease, 2.3), 1.3, 2.8),
    reps: Math.max(0, Math.round(num(raw.reps, 0))),
    lapses: Math.max(0, Math.round(num(raw.lapses, 0))),
    introduced: Boolean(raw.introduced) || num(raw.reps, 0) > 0,
    lastReviewed: typeof raw.lastReviewed === 'number' ? raw.lastReviewed : null,
    lastRating: RATINGS.includes(raw.lastRating as Rating)
      ? (raw.lastRating as Rating)
      : undefined,
    lastMistakeAt: lastMistakeAt > 0 ? lastMistakeAt : undefined,
  }
}

function normalizeDeckSettings(raw: unknown): DeckStudySettings {
  const base: DeckStudySettings = {
    newPerDay: null,
    reviewLimit: null,
    sessionSize: null,
    sessionOrder: null,
    order: 'order',
    allowNew: true,
    studyMode: 'global',
  }
  if (!isObj(raw)) return base

  return {
    newPerDay:
      raw.newPerDay === null || raw.newPerDay === undefined
        ? null
        : clamp(Math.round(num(raw.newPerDay, 1)), 1, 500),
    reviewLimit:
      raw.reviewLimit === null || raw.reviewLimit === undefined
        ? null
        : clamp(Math.round(num(raw.reviewLimit, 1)), 1, 2000),
    sessionSize:
      raw.sessionSize === null || raw.sessionSize === undefined
        ? null
        : clamp(Math.round(num(raw.sessionSize, 0)), 0, 500),
    sessionOrder: SESSION_ORDERS.includes(raw.sessionOrder as SessionOrder)
      ? (raw.sessionOrder as SessionOrder)
      : null,
    order: DECK_ORDERS.includes(raw.order as DeckOrder)
      ? (raw.order as DeckOrder)
      : base.order,
    allowNew: raw.allowNew !== false,
    studyMode: DECK_STUDY_MODES.includes(raw.studyMode as DeckStudyMode)
      ? (raw.studyMode as DeckStudyMode)
      : base.studyMode,
  }
}

function normalizeDeck(raw: unknown): Deck | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id.trim()) return null
  const builtin = Boolean(raw.builtin)
  const defaultTemplate = isCardTemplate(raw.defaultTemplate)
    ? raw.defaultTemplate
    : legacyDeckTemplate(raw.kind, builtin)
  const system =
    raw.system === true || (builtin && defaultTemplate === 'kana')
  const settings = normalizeDeckSettings(raw.settings)
  if (system) {
    settings.newPerDay = null
    settings.reviewLimit = null
    settings.sessionSize = null
    settings.allowNew = true
    settings.studyMode = 'global'
    settings.sessionOrder = settings.sessionOrder ?? 'deck'
  }
  return {
    id: raw.id,
    name: str(raw.name, ''),
    nameJp: str(raw.nameJp, ''),
    description: str(raw.description, ''),
    accent: /^#[0-9a-f]{6}$/i.test(str(raw.accent)) ? str(raw.accent) : '#E1523D',
    builtin,
    system,
    defaultTemplate,
    settings,
    createdAt: num(raw.createdAt, Date.now()),
  }
}

const CARD_GROUPS: CardGroup[] = ['basic', 'voiced', 'custom']
const READING_TYPES: KanjiReadingType[] = ['on', 'kun', 'nanori']
const RATINGS: Rating[] = ['again', 'hard', 'good', 'easy']
function normalizeReadings(raw: unknown): CardReading[] {
  if (!Array.isArray(raw)) return []
  const result: CardReading[] = []
  for (const item of raw) {
    if (!isObj(item)) continue
    const kana = str(item.kana).trim()
    const transcription = str(item.transcription).trim()
    if (!kana && !transcription) continue
    const type = READING_TYPES.includes(item.type as KanjiReadingType)
      ? (item.type as KanjiReadingType)
      : undefined
    result.push({
      id: typeof item.id === 'string' && item.id ? item.id : uid('reading'),
      kana,
      transcription,
      ...(type ? { type } : {}),
    })
  }
  return result
}

function normalizeVerbClass(raw: unknown): VerbClass | undefined {
  return VERB_CLASSES.includes(raw as VerbClass) ? (raw as VerbClass) : undefined
}

function normalizeVerbForms(
  raw: unknown,
): Partial<Record<VerbFormKey, string>> | undefined {
  if (!isObj(raw)) return undefined
  const forms: Partial<Record<VerbFormKey, string>> = {}
  for (const { key } of VERB_FORMS) {
    const value = str(raw[key]).trim()
    if (value) forms[key] = value
  }
  return Object.keys(forms).length ? forms : undefined
}

function normalizeAdjectiveClass(raw: unknown): AdjectiveClass | undefined {
  return ADJECTIVE_CLASSES.includes(raw as AdjectiveClass)
    ? (raw as AdjectiveClass)
    : undefined
}

function normalizeAdjectiveForms(
  raw: unknown,
): Partial<Record<AdjectiveFormKey, string>> | undefined {
  if (!isObj(raw)) return undefined
  const forms: Partial<Record<AdjectiveFormKey, string>> = {}
  for (const { key } of ADJECTIVE_FORMS) {
    const value = str(raw[key]).trim()
    if (value) forms[key] = value
  }
  return Object.keys(forms).length ? forms : undefined
}

function normalizeObservedForms(raw: unknown): string[] | undefined {
  const values = [
    ...new Set(strArray(raw).map((value) => value.trim()).filter(Boolean)),
  ]
  return values.length ? values : undefined
}

function normalizeCardOrigin(raw: unknown): CardOrigin | undefined {
  if (!isObj(raw)) return undefined
  const textId = str(raw.textId).trim()
  const quote = str(raw.quote).trim()
  if (!textId || !quote) return undefined
  const textSource = str(raw.textSource).trim()
  return {
    textId,
    textTitle: str(raw.textTitle).trim(),
    ...(textSource ? { textSource } : {}),
    quote,
    start: Math.max(0, Math.round(num(raw.start, 0))),
    end: Math.max(0, Math.round(num(raw.end, 0))),
    sentence: str(raw.sentence).trim() || quote,
    sentenceStart: Math.max(0, Math.round(num(raw.sentenceStart, 0))),
    sentenceEnd: Math.max(0, Math.round(num(raw.sentenceEnd, 0))),
  }
}

function normalizeCard(
  raw: unknown,
  templateByDeck?: Map<string, CardTemplate>,
): Card | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || typeof raw.deckId !== 'string') return null
  const rawFront = str(raw.front)
  const front =
    rawFront.trim() ||
    str(raw.kanjiForm).trim() ||
    str(raw.kanaForm).trim()
  if (!front) return null
  const group = CARD_GROUPS.includes(raw.group as CardGroup)
    ? (raw.group as CardGroup)
    : 'custom'
  const srs = normalizeSrs(raw.srs)
  const legacyMistakeAt = num(raw.lastMistakeAt, 0)
  if (!srs.lastMistakeAt && legacyMistakeAt > 0) {
    // Миграция старого формата: ошибка раньше лежала в контенте карточки.
    srs.lastMistakeAt = legacyMistakeAt
  }
  const readings = normalizeReadings(raw.readings)
  const deckTemplate = templateByDeck?.get(raw.deckId)
  const singleKana =
    group !== 'custom' &&
    /^[\u3041-\u3096\u309d-\u309f\u30a1-\u30fa\u30fc-\u30ff]$/.test(front)
  const template: CardTemplate = isCardTemplate(raw.template)
    ? raw.template
    : deckTemplate ??
      (readings.length
        ? 'kanji'
        : singleKana
          ? 'kana'
          : 'word')

  // Явные формы важнее догадки. Если их нет, сохраняем написание как одну
  // из форм: кана-форма для каны, кандзи-форма для кандзи и смешанных слов.
  // У фразы отдельных кана/кандзи-форм нет.
  let kanaForm = str(raw.kanaForm).trim()
  let kanjiForm = str(raw.kanjiForm).trim()
  if (template === 'kanji' || template === 'phrase') {
    kanaForm = ''
    kanjiForm = ''
  } else if (!kanaForm && !kanjiForm) {
    if (detectKanaScript(front)) kanaForm = front
    else kanjiForm = front
  }

  const origin = normalizeCardOrigin(raw.origin)
  const literal = str(raw.literal).trim()
  const situation = str(raw.situation).trim()
  const expectedResponse = str(raw.expectedResponse).trim()
  const politeness =
    typeof raw.politeness === 'string' &&
    PHRASE_POLITENESS.includes(raw.politeness as PhrasePoliteness)
      ? (raw.politeness as PhrasePoliteness)
      : undefined

  return {
    id: raw.id,
    deckId: raw.deckId,
    template,
    verbClass: normalizeVerbClass(raw.verbClass),
    verbForms: normalizeVerbForms(raw.verbForms),
    adjectiveClass: normalizeAdjectiveClass(raw.adjectiveClass),
    adjectiveForms: normalizeAdjectiveForms(raw.adjectiveForms),
    front,
    ...(kanaForm ? { kanaForm } : {}),
    ...(kanjiForm ? { kanjiForm } : {}),
    reading: str(raw.reading),
    meaning: str(raw.meaning),
    note: str(raw.note),
    ...(origin ? { origin } : {}),
    ...(literal ? { literal } : {}),
    ...(situation ? { situation } : {}),
    ...(expectedResponse ? { expectedResponse } : {}),
    ...(politeness ? { politeness } : {}),
    observedForms: normalizeObservedForms(raw.observedForms),
    mnemonic: str(raw.mnemonic),
    tags: strArray(raw.tags),
    suspended: Boolean(raw.suspended),
    // Признак письменности не хранится отдельно от текста: пересчитываем
    // при каждой загрузке, чтобы старые карточки получили его автоматически.
    script: detectKanaScript(front) ?? undefined,
    readings,
    group,
    order: num(raw.order, 0),
    srs,
    createdAt: num(raw.createdAt, Date.now()),
  }
}

/** Читает корзину. Старые записи колод раскладываются на отдельные карточки. */
function normalizeTrash(
  raw: unknown,
  retentionDays: number,
  storyIds: Set<string>,
  templateByDeck: Map<string, CardTemplate>,
): TrashEntry[] {
  if (!Array.isArray(raw)) return []
  const entries: TrashEntry[] = []

  for (const item of raw) {
    if (!isObj(item)) continue
    const deletedAt = num(item.deletedAt, 0)
    if (deletedAt <= 0) continue

    if (item.kind === 'card') {
      const card = normalizeCard(item.card, templateByDeck)
      if (!card) continue
      entries.push({ id: card.id, kind: 'card', deletedAt, card })
      continue
    }

    if (item.kind === 'text') {
      const text = normalizeText(item.text, storyIds)
      if (!text) continue
      entries.push({ id: text.id, kind: 'text', deletedAt, text })
      continue
    }

    if (item.kind === 'deck') {
      const deck = normalizeDeck(item.deck)
      if (!deck) continue
      const seen = new Set<string>()
      for (const rawCard of Array.isArray(item.cards) ? item.cards : []) {
        const card = normalizeCard(rawCard, templateByDeck)
        if (!card || card.deckId !== deck.id || seen.has(card.id)) continue
        seen.add(card.id)
        entries.push({ id: card.id, kind: 'card', deletedAt, card })
      }
    }
  }

  return pruneTrash(entries, Date.now(), retentionDays)
}

/** Читает истории, отбрасывая пустые и повторяющиеся записи. */
function normalizeStories(raw: unknown): TextStory[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const stories: TextStory[] = []

  for (const item of raw) {
    if (!isObj(item)) continue
    const title = str(item.title).trim()
    if (!title) continue
    const id =
      typeof item.id === 'string' && item.id.trim() ? item.id.trim() : uid('story')
    if (seen.has(id)) continue
    seen.add(id)
    stories.push({
      id,
      title,
      createdAt: num(item.createdAt, Date.now()),
    })
  }

  return stories
}

function normalizeText(
  raw: unknown,
  storyIds: Set<string>,
): TextDocument | null {
  if (!isObj(raw)) return null
  const title = str(raw.title).trim()
  const body = str(raw.body)
  if (!title || !body.trim()) return null
  const id =
    typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : uid('text')
  const storyId =
    typeof raw.storyId === 'string' && storyIds.has(raw.storyId)
      ? raw.storyId
      : undefined
  const source = str(raw.source).trim() || undefined
  return {
    id,
    title,
    body,
    ...(source ? { source } : {}),
    ...(storyId ? { storyId } : {}),
    marks: normalizeTextMarks(raw.marks, body),
    translations: normalizeTextTranslations(raw.translations, body),
    glosses: normalizeTextGlosses(raw.glosses),
    createdAt: num(raw.createdAt, Date.now()),
  }
}

/** Читает загруженные тексты, отбрасывая пустые и повторяющиеся записи. */
function normalizeTexts(raw: unknown, storyIds: Set<string>): TextDocument[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const texts: TextDocument[] = []

  for (const item of raw) {
    const text = normalizeText(item, storyIds)
    if (!text || seen.has(text.id)) continue
    seen.add(text.id)
    texts.push(text)
  }

  return texts
}

function normalizeTextMarks(raw: unknown, body: string): TextMark[] {
  if (!Array.isArray(raw)) return []
  const marks: TextMark[] = []
  const items = raw
    .filter(isObj)
    .map((item) => ({
      start: Math.round(num(item.start, -1)),
      end: Math.round(num(item.end, -1)),
      cardIds: [...new Set(strArray(item.cardIds).filter(Boolean))],
      manual: item.manual === true,
    }))
    .sort((a, b) => a.start - b.start)

  let lastEnd = 0
  for (const item of items) {
    if (item.start < lastEnd || item.start < 0 || item.end > body.length) continue
    if (item.start >= item.end || item.cardIds.length === 0) continue
    marks.push(item)
    lastEnd = item.end
  }
  return marks
}

function normalizeTextTranslations(raw: unknown, body: string): TextTranslation[] {
  if (!Array.isArray(raw)) return []
  const translations: TextTranslation[] = []
  const seen = new Set<string>()
  const items = raw
    .filter(isObj)
    .map((item) => ({
      start: Math.round(num(item.start, -1)),
      end: Math.round(num(item.end, -1)),
      text: str(item.text).trim(),
    }))
    .sort((a, b) => a.start - b.start)

  for (const item of items) {
    if (!item.text || item.start < 0 || item.end > body.length) continue
    if (item.start >= item.end) continue
    const key = `${item.start}:${item.end}`
    if (seen.has(key)) continue
    seen.add(key)
    translations.push(item)
  }
  return translations
}

function normalizeTextGlosses(raw: unknown): TextGloss[] {
  if (!Array.isArray(raw)) return []
  const glosses: TextGloss[] = []
  const seen = new Set<string>()

  for (const item of raw.filter(isObj)) {
    const term = str(item.term).trim()
    const gloss = str(item.gloss).trim()
    if (!term || !gloss) continue
    const lemma = str(item.lemma).trim()
    const pos = str(item.pos).trim()
    const entryId =
      typeof item.entryId === 'number' &&
      Number.isSafeInteger(item.entryId) &&
      item.entryId > 0
        ? item.entryId
        : undefined
    const variantIds = Array.isArray(item.variantIds)
      ? item.variantIds.filter(
          (id): id is number =>
            typeof id === 'number' && Number.isSafeInteger(id) && id > 0,
        )
      : undefined
    const kinds = Array.isArray(item.kinds)
      ? item.kinds.map((kind) => str(kind).trim()).filter(Boolean)
      : undefined
    const key = entryId !== undefined
      ? `id:${entryId}:${pos}`
      : lemma || pos
        ? `lemma:${lemma || term}:${pos}`
        : `term:${term}`
    if (seen.has(key)) continue
    seen.add(key)
    const entry: TextGloss = { term, gloss }
    if (lemma) entry.lemma = lemma
    if (pos) entry.pos = pos
    if (entryId !== undefined) entry.entryId = entryId
    if (variantIds?.length) entry.variantIds = variantIds
    if (kinds?.length) entry.kinds = kinds
    glosses.push(entry)
  }

  return glosses
}

function normalizeStudySetOptions(raw: unknown): CustomStudyOptions {
  const value = isObj(raw) ? raw : {}
  const limit = Math.max(0, Math.round(num(value.limit, 50)))
  const deckId = typeof value.deckId === 'string' && value.deckId.trim()
    ? value.deckId.trim()
    : 'all'
  const status = CUSTOM_STUDY_STATUSES.includes(value.status as CustomStudyStatus)
    ? (value.status as CustomStudyStatus)
    : 'all'
  const kind = CUSTOM_STUDY_KINDS.includes(value.kind as CustomStudyKind)
    ? (value.kind as CustomStudyKind)
    : 'all'
  const tag = typeof value.tag === 'string' && value.tag.trim()
    ? value.tag.trim()
    : undefined
  const script =
    value.script === 'hiragana' || value.script === 'katakana'
      ? (value.script as KanaScriptFilter)
      : undefined
  const sessionSize =
    value.sessionSize === undefined
      ? undefined
      : clamp(Math.round(num(value.sessionSize, 0)), 0, 500)
  const order =
    value.order === 'random' || value.order === 'deck'
      ? (value.order as CustomStudyOrder)
      : undefined
  return {
    deckId,
    status,
    kind,
    // Для кандзи фильтр по письменности не имеет смысла.
    script: kind === 'kanji' ? undefined : script,
    tag,
    knownCharsOnly: value.knownCharsOnly === true ? true : undefined,
    limit,
    sessionSize,
    order,
  }
}

function normalizeStudySets(raw: unknown): StudySet[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const result: StudySet[] = []
  for (const item of raw) {
    if (!isObj(item)) continue
    const id = typeof item.id === 'string' && item.id ? item.id : uid('set')
    if (seen.has(id)) continue
    const name = str(item.name).trim()
    if (!name) continue
    seen.add(id)
    const createdAt = num(item.createdAt, Date.now())
    result.push({
      id,
      name,
      options: normalizeStudySetOptions(item.options),
      createdAt,
      updatedAt: num(item.updatedAt, createdAt),
    })
  }
  return result
}

function normalizeTotals(raw: unknown): StudyTotals | null {
  if (!isObj(raw)) return null
  return {
    reviews: Math.max(0, Math.round(num(raw.reviews, 0))),
    correct: Math.max(0, Math.round(num(raw.correct, 0))),
    newCards: Math.max(0, Math.round(num(raw.newCards, 0))),
    ms: Math.max(0, num(raw.ms, 0)),
  }
}

function normalizeDeckCounts(raw: unknown): Record<string, number> | undefined {
  if (!isObj(raw)) return undefined
  const counts: Record<string, number> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!key || typeof value !== 'number' || !Number.isFinite(value)) continue
    const count = Math.max(0, Math.round(value))
    if (count > 0) counts[key] = count
  }
  return Object.keys(counts).length ? counts : undefined
}

function normalizeHistory(raw: unknown): Record<string, DayStat> {
  if (!isObj(raw)) return {}
  const history: Record<string, DayStat> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !isObj(value)) continue
    const day: DayStat = normalizeTotals(value) ?? { reviews: 0, correct: 0, newCards: 0, ms: 0 }
    const work = Math.max(0, Math.round(num(value.work, 0)))
    if (work > 0) day.work = work
    const writing = normalizeTotals(value.writing)
    if (writing && (writing.reviews || writing.correct || writing.newCards || writing.ms)) {
      // Письмо — подмножество общего счётчика дня.
      day.reviews = Math.max(day.reviews, writing.reviews)
      day.correct = Math.max(day.correct, writing.correct)
      day.newCards = Math.max(day.newCards, writing.newCards)
      day.ms = Math.max(day.ms, writing.ms)
      day.writing = writing
    }
    const input = normalizeTotals(value.input)
    if (input && (input.reviews || input.correct || input.newCards || input.ms)) {
      // Ввод ответа — тоже подмножество общего счётчика дня.
      day.reviews = Math.max(day.reviews, input.reviews)
      day.correct = Math.max(day.correct, input.correct)
      day.newCards = Math.max(day.newCards, input.newCards)
      day.ms = Math.max(day.ms, input.ms)
      day.input = input
    }
    const newByDeck = normalizeDeckCounts(value.newByDeck)
    if (newByDeck) day.newByDeck = newByDeck
    const reviewByDeck = normalizeDeckCounts(value.reviewByDeck)
    if (reviewByDeck) day.reviewByDeck = reviewByDeck
    history[key] = day
  }
  return history
}

function normalizeSettings(raw: unknown): Settings {
  const base: Settings = {
    theme: 'system',
    newPerDay: 10,
    defaultTranscription: 'romaji',
    studyMode: 'reading',
    readingInput: false,
    studyScript: 'kanji',
    furigana: 'off',
    writingDifficulty: 'normal',
    dailyGoalType: 'reviews',
    dailyReviewGoal: 20,
    dailyMinuteGoal: 15,
    goalReviews: 1000,
    goalCards: 100,
    goalStreak: 30,
    sessionSize: 0,
    sessionOrder: 'reviews-first',
    srs: { ...STANDARD_SRS_SETTINGS },
    studyShowVerbForms: true,
    studyShowAdjectiveForms: true,
    dayStartHour: 0,
    leechThreshold: 0,
    ttsVoiceURI: null,
    ttsRate: 0.85,
    ttsAutoplay: 'off',
    duplicateAction: 'ask',
    language: DEFAULT_LOCALE,
    // Для уже существующих данных знакомство не показываем повторно.
    onboardingDone: true,
    // Тур автоматически предлагаем только новым установкам.
    tourDone: true,
    textUnderlines: true,
    textGlossMarks: true,
    cardTemplateMigration: 0,
    autoBackup: 'daily',
    backupFolder: null,
    trashRetentionDays: DEFAULT_TRASH_RETENTION_DAYS,
  }
  if (!isObj(raw)) return base
  return {
    theme: THEMES.includes(raw.theme as Theme) ? (raw.theme as Theme) : base.theme,
    newPerDay: clamp(Math.round(num(raw.newPerDay, base.newPerDay)), 1, 50),
    defaultTranscription:
      raw.defaultTranscription === 'cyrillic' ? 'cyrillic' : 'romaji',
    studyMode: STUDY_MODES.includes(raw.studyMode as StudyMode)
      ? (raw.studyMode as StudyMode)
      : base.studyMode,
    readingInput: raw.readingInput === true,
    studyScript: STUDY_SCRIPTS.includes(raw.studyScript as StudyScript)
      ? (raw.studyScript as StudyScript)
      : base.studyScript,
    furigana: FURIGANA_MODES.includes(raw.furigana as FuriganaMode)
      ? (raw.furigana as FuriganaMode)
      : base.furigana,
    writingDifficulty: WRITING_DIFFICULTIES.includes(raw.writingDifficulty as WritingDifficulty)
      ? (raw.writingDifficulty as WritingDifficulty)
      : base.writingDifficulty,
    dailyGoalType: DAILY_GOAL_TYPES.includes(raw.dailyGoalType as DailyGoalType)
      ? (raw.dailyGoalType as DailyGoalType)
      : base.dailyGoalType,
    dailyReviewGoal: clamp(
      Math.round(num(raw.dailyReviewGoal, base.dailyReviewGoal)),
      1,
      500,
    ),
    dailyMinuteGoal: clamp(
      Math.round(num(raw.dailyMinuteGoal, base.dailyMinuteGoal)),
      5,
      600,
    ),
    goalReviews: clamp(Math.round(num(raw.goalReviews, base.goalReviews)), 10, 1_000_000),
    goalCards: clamp(Math.round(num(raw.goalCards, base.goalCards)), 1, 100_000),
    goalStreak: clamp(Math.round(num(raw.goalStreak, base.goalStreak)), 1, 10_000),
    sessionSize: clamp(Math.round(num(raw.sessionSize, base.sessionSize)), 0, 500),
    sessionOrder: SESSION_ORDERS.includes(raw.sessionOrder as SessionOrder)
      ? (raw.sessionOrder as SessionOrder)
      : base.sessionOrder,
    srs: resolveSrsSettings(raw.srs),
    studyShowVerbForms: raw.studyShowVerbForms !== false,
    studyShowAdjectiveForms: raw.studyShowAdjectiveForms !== false,
    dayStartHour: clamp(Math.round(num(raw.dayStartHour, base.dayStartHour)), 0, 12),
    leechThreshold: clamp(Math.round(num(raw.leechThreshold, base.leechThreshold)), 0, 50),
    ttsVoiceURI:
      typeof raw.ttsVoiceURI === 'string' && raw.ttsVoiceURI.trim()
        ? raw.ttsVoiceURI.trim()
        : null,
    ttsRate: clamp(num(raw.ttsRate, base.ttsRate), 0.5, 1.5),
    ttsAutoplay: TTS_AUTOPLAY.includes(raw.ttsAutoplay as TtsAutoplay)
      ? (raw.ttsAutoplay as TtsAutoplay)
      : base.ttsAutoplay,
    duplicateAction: normalizeDuplicateAction(
      raw.duplicateAction,
      raw.duplicatePolicy,
      raw.duplicateChecks,
    ),
    language: isLocaleCode(raw.language) ? raw.language : base.language,
    onboardingDone: raw.onboardingDone !== false,
    tourDone: raw.tourDone !== false,
    textUnderlines: raw.textUnderlines !== false,
    textGlossMarks: raw.textGlossMarks !== false,
    cardTemplateMigration: raw.cardTemplateMigration === 1 ? 1 : 0,
    autoBackup: AUTO_BACKUP_FREQUENCIES.includes(raw.autoBackup as AutoBackupFrequency)
      ? (raw.autoBackup as AutoBackupFrequency)
      : base.autoBackup,
    backupFolder:
      typeof raw.backupFolder === 'string' && raw.backupFolder.trim()
        ? raw.backupFolder.trim()
        : null,
    trashRetentionDays: (() => {
      const value = Math.round(num(raw.trashRetentionDays, base.trashRetentionDays))
      if (value === 0) return 0
      return clamp(value, 1, MAX_TRASH_RETENTION_DAYS)
    })(),
  }
}

function stripLegacyN5Text(cards: Card[]): void {
  for (const card of cards) {
    const number = card.id.match(/^kanji-n5-(\d{3})$/)?.[1]
    if (!number) continue

    const legacyMeaning = LEGACY_N5_MEANINGS[number]
    if (legacyMeaning && card.meaning === legacyMeaning) {
      card.meaning = ''
    }
  }
}

/**
 * Нормализует только колоды и карточки из резервной копии — без seed-данных.
 * Нужна для предпросмотра и объединения, чтобы не подмешивать встроенные колоды.
 */
export function normalizeImported(raw: unknown): { decks: Deck[]; cards: Card[] } {
  if (!isObj(raw)) return { decks: [], cards: [] }

  const normalizedDecks = (Array.isArray(raw.decks) ? raw.decks : [])
    .map(normalizeDeck)
    .filter((deck): deck is Deck => deck !== null)
  const decks = migrateKanaDecks(normalizedDecks)
  const templateByDeck = new Map(
    decks.map((deck) => [deck.id, deck.defaultTemplate] as const),
  )
  const systemDecks = systemDeckIds(decks)
  const cards = migrateKanaCards(
    (Array.isArray(raw.cards) ? raw.cards : [])
      .map((card) => normalizeCard(card, templateByDeck))
      .filter((card): card is Card => card !== null),
    systemDecks,
  )

  const seenDecks = new Set<string>()
  const uniqueDecks = decks.filter((deck) => {
    if (seenDecks.has(deck.id)) return false
    seenDecks.add(deck.id)
    return true
  })

  const validDeckIds = new Set(uniqueDecks.map((deck) => deck.id))
  const seenCards = new Set<string>()
  const uniqueCards = cards.filter((card) => {
    if (!validDeckIds.has(card.deckId) || seenCards.has(card.id)) return false
    seenCards.add(card.id)
    return true
  })

  return { decks: uniqueDecks, cards: uniqueCards }
}

function dataVersion(raw: unknown): number {
  if (!isObj(raw)) return DATA_VERSION
  const value = raw.version
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1
  return Math.min(Math.max(1, Math.floor(value)), DATA_VERSION)
}

export function normalizeData(raw: unknown): AppData {
  const seed = createBaseSeedData()
  if (!isObj(raw)) return createSeedData()

  const normalizedDecks = (Array.isArray(raw.decks) ? raw.decks : [])
    .map(normalizeDeck)
    .filter((deck): deck is Deck => deck !== null)
  const decks = normalizedDecks

  const templateByDeck = new Map<string, CardTemplate>()
  for (const deck of seed.decks) templateByDeck.set(deck.id, deck.defaultTemplate)
  for (const deck of decks) templateByDeck.set(deck.id, deck.defaultTemplate)

  const cards = (Array.isArray(raw.cards) ? raw.cards : [])
    .map((card) => normalizeCard(card, templateByDeck))
    .filter((card): card is Card => card !== null)

  const seenDecks = new Set<string>()
  const uniqueDecks = decks.filter((deck) => {
    if (seenDecks.has(deck.id)) return false
    seenDecks.add(deck.id)
    return true
  })

  const seenCards = new Set<string>()
  const uniqueCards = cards.filter((card) => {
    if (seenCards.has(card.id)) return false
    seenCards.add(card.id)
    return true
  })

  const mergedDecks: Deck[] = [
    ...seed.decks.filter((seedDeck) => !uniqueDecks.some((deck) => deck.id === seedDeck.id)),
    ...uniqueDecks,
  ]

  const validDeckIds = new Set(mergedDecks.map((deck) => deck.id))
  const existingCardIds = new Set(uniqueCards.map((card) => card.id))
  const restoredSeedCards = seed.cards.filter(
    (card) => validDeckIds.has(card.deckId) && !existingCardIds.has(card.id),
  )

  const mergedCards = [...uniqueCards, ...restoredSeedCards].filter((card) =>
    validDeckIds.has(card.deckId),
  )

  stripLegacyN5Text(mergedCards)

  const settings = normalizeSettings(raw.settings)
  const stories = normalizeStories(raw.stories)
  const storyIds = new Set(stories.map((story) => story.id))
  const mergedTemplateByDeck = new Map(
    mergedDecks.map((deck) => [deck.id, deck.defaultTemplate] as const),
  )
  const trash = normalizeTrash(
    raw.trash,
    settings.trashRetentionDays,
    storyIds,
    mergedTemplateByDeck,
  )

  const normalized: AppData = {
    version: dataVersion(raw),
    decks: mergedDecks,
    cards: mergedCards,
    texts: normalizeTexts(raw.texts, storyIds),
    stories,
    studySets: normalizeStudySets(raw.studySets),
    installedPacks: [...new Set(strArray(raw.installedPacks))],
    trash,
    history: normalizeHistory(raw.history),
    settings,
    createdAt: num(raw.createdAt, Date.now()),
  }

  return migrateData(normalized)
}
