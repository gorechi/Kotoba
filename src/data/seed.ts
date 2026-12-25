import type { Card, Deck, StudySet, TrashEntry } from '../types'
import { freshSrs, STANDARD_SRS_SETTINGS } from '../lib/srs'
import { DEFAULT_DECK_SETTINGS } from '../lib/deck-settings'
import { detectSystemLocale } from '../lib/i18n'
import { detectKanaScript } from '../lib/kana-script'
import { DATA_VERSION } from '../lib/data-version'
import {
  HIRAGANA_BASIC,
  HIRAGANA_VOICED,
  KATAKANA_BASIC,
  KATAKANA_VOICED,
  type KanaSeed,
} from './kana'

function createSeedDecks(now = Date.now()): Deck[] {
  return [
    {
      id: 'hiragana',
      name: '',
      nameJp: 'ひらがな',
      description: '',
      accent: '#E1523D',
      builtin: true,
      system: true,
      defaultTemplate: 'kana',
      settings: { ...DEFAULT_DECK_SETTINGS, sessionOrder: 'deck' },
      createdAt: now,
    },
    {
      id: 'katakana',
      name: '',
      nameJp: 'カタカナ',
      description: '',
      accent: '#4A5FC1',
      builtin: true,
      system: true,
      defaultTemplate: 'kana',
      settings: { ...DEFAULT_DECK_SETTINGS, sessionOrder: 'deck' },
      createdAt: now,
    },
  ]
}

export function createBaseSeedData(now = Date.now()) {
  const decks = createSeedDecks(now)
  const cards: Card[] = [
    ...seedCards('hiragana', 'hira', HIRAGANA_BASIC, 'basic', 1, now),
    ...seedCards('hiragana', 'hira', HIRAGANA_VOICED, 'voiced', 101, now),
    ...seedCards('katakana', 'kata', KATAKANA_BASIC, 'basic', 1, now),
    ...seedCards('katakana', 'kata', KATAKANA_VOICED, 'voiced', 101, now),
  ]

  return {
    version: DATA_VERSION,
    decks,
    cards,
    texts: [],
    stories: [],
    studySets: [] as StudySet[],
    installedPacks: [] as string[],
    trash: [] as TrashEntry[],
    history: {} as Record<string, { reviews: number; correct: number; newCards: number; ms: number }>,
    settings: {
      theme: 'system' as const,
      newPerDay: 10,
      defaultTranscription: 'romaji' as const,
      studyMode: 'reading' as const,
      readingInput: false,
      studyScript: 'kanji' as const,
      furigana: 'off' as const,
      furiganaUnknownOnly: false,
      writingDifficulty: 'normal' as const,
      dailyGoalType: 'reviews' as const,
      dailyReviewGoal: 20,
      dailyMinuteGoal: 15,
      goalReviews: 1000,
      goalCards: 100,
      goalStreak: 30,
      sessionSize: 0,
      sessionOrder: 'reviews-first' as const,
      srs: { ...STANDARD_SRS_SETTINGS },
      studyShowVerbForms: true,
      studyShowAdjectiveForms: true,
      dayStartHour: 0,
      leechThreshold: 0,
      ttsVoiceURI: null,
      ttsRate: 0.85,
      ttsAutoplay: 'off' as const,
      duplicateAction: 'ask' as const,
      language: detectSystemLocale(),
      onboardingDone: false,
      tourDone: false,
      textUnderlines: true,
      textGlossMarks: true,
      cardTemplateMigration: 1,
      autoBackup: 'daily' as const,
      backupFolder: null,
      trashRetentionDays: 10,
    },
    createdAt: now,
  }
}

export function createSeedData(now = Date.now()) {
  // Kanji packs are installed lazily after the app shell is ready,
  // so their data does not end up in the initial JavaScript bundle.
  return createBaseSeedData(now)
}

function seedCards(
  deckId: string,
  prefix: string,
  seeds: KanaSeed[],
  group: 'basic' | 'voiced',
  startIndex: number,
  now: number,
): Card[] {
  return seeds.map((seed, index) => ({
    id: `${prefix}-${group}-${index + 1}`,
    deckId,
    template: 'kana',
    front: seed.kana,
    reading: seed.romaji,
    meaning: '',
    note: '',
    mnemonic: '',
    tags: [],
    script: detectKanaScript(seed.kana) ?? undefined,
    readings: [],
    group,
    order: startIndex + index,
    srs: freshSrs(),
    createdAt: now,
  }))
}
