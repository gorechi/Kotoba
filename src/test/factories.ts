import type {
  AppData,
  Card,
  DayStat,
  Deck,
  DeckStudySettings,
  SavedSession,
  Settings,
  SrsState,
  StudyTotals,
} from '../types'
import { freshSrs, STANDARD_SRS_SETTINGS } from '../lib/srs'
import { DATA_VERSION } from '../lib/data-version'

export function makeSrs(patch: Partial<SrsState> = {}): SrsState {
  return { ...freshSrs(), ...patch }
}

function makeTotals(patch: Partial<StudyTotals> = {}): StudyTotals {
  return { reviews: 0, correct: 0, newCards: 0, ms: 0, ...patch }
}

export function makeDayStat(patch: Partial<DayStat> = {}): DayStat {
  return { ...makeTotals(), ...patch }
}

export function makeDeck(patch: Partial<Deck> = {}): Deck {
  return {
    id: 'deck-1',
    name: 'Test deck',
    nameJp: 'テスト',
    description: '',
    accent: '#E1523D',
    builtin: false,
    defaultTemplate: 'word',
    createdAt: 0,
    ...patch,
  }
}

export function makeDeckSettings(patch: Partial<DeckStudySettings> = {}): DeckStudySettings {
  return {
    newPerDay: null,
    reviewLimit: null,
    sessionSize: null,
    sessionOrder: null,
    order: 'order',
    allowNew: true,
    studyMode: 'global',
    ...patch,
  }
}

export function makeCard(patch: Partial<Card> = {}): Card {
  return {
    id: 'card-1',
    deckId: 'deck-1',
    template: 'word',
    front: 'ひらがな',
    reading: 'hiragana',
    meaning: 'hiragana',
    note: '',
    mnemonic: '',
    tags: [],
    readings: [],
    group: 'custom',
    order: 0,
    srs: makeSrs(),
    createdAt: 0,
    ...patch,
  }
}

export function makeSavedSession(patch: Partial<SavedSession> = {}): SavedSession {
  return {
    deckId: 'deck-1',
    items: [{ cardId: 'card-1', isNew: false }],
    pos: 0,
    mode: 'reading',
    stats: {
      reviews: 0,
      correct: 0,
      newCards: 0,
      startedAt: 1000,
      inputAttempts: 0,
      inputCorrect: 0,
    },
    mistakes: [],
    savedAt: 2000,
    ...patch,
  }
}

export function makeSettings(patch: Partial<Settings> = {}): Settings {
  return {
    theme: 'light',
    newPerDay: 10,
    defaultTranscription: 'romaji',
    studyMode: 'reading',
    readingInput: false,
    studyScript: 'kanji',
    furigana: 'off',
    furiganaUnknownOnly: false,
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
    language: 'en',
    onboardingDone: true,
    tourDone: true,
    textUnderlines: true,
    textGlossMarks: true,
    cardTemplateMigration: 1,
    autoBackup: 'daily',
    backupFolder: null,
    trashRetentionDays: 10,
    ...patch,
  }
}

export function makeData(patch: Partial<AppData> = {}): AppData {
  return {
    version: DATA_VERSION,
    decks: [makeDeck()],
    cards: [makeCard()],
    texts: [],
    stories: [],
    studySets: [],
    installedPacks: [],
    trash: [],
    history: {},
    settings: makeSettings(),
    createdAt: 0,
    ...patch,
  }
}
