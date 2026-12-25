export type Rating = 'again' | 'hard' | 'good' | 'easy'
export type Theme = 'light' | 'dark' | 'system'
export type CardGroup = 'basic' | 'voiced' | 'custom'
/** Шаблон карточки: как устроены её лицо и оборот. */
export type CardTemplate = 'kana' | 'kanji' | 'word' | 'verb' | 'adjective' | 'phrase'

/** Вежливость фразы. */
export type PhrasePoliteness = 'neutral' | 'polite' | 'rough'

/** Класс японского глагола. */
export type VerbClass = 'godan' | 'ichidan' | 'suru' | 'kuru'

/** Основные формы глагола. */
export type VerbFormKey =
  | 'dictionary'
  | 'masu'
  | 'masen'
  | 'mashita'
  | 'masenDeshita'
  | 'te'
  | 'ta'
  | 'nai'
  | 'nakatta'
  | 'potential'
  | 'passive'
  | 'causative'
  | 'causativePassive'
  | 'volitional'
  | 'conditional'
  | 'imperative'
  | 'tai'
  | 'progressive'

/** Тип прилагательного. */
export type AdjectiveClass = 'i' | 'na'

/** Основные формы прилагательного. */
export type AdjectiveFormKey =
  | 'dictionary'
  | 'attributive'
  | 'negative'
  | 'past'
  | 'pastNegative'
  | 'te'
  | 'adverb'
  | 'conditional'
  | 'polite'
  | 'politeNegative'
  | 'politePast'
  | 'politePastNegative'
  | 'presumptive'
  | 'nominal'
  | 'sou'
  | 'sugiru'
  | 'naru'
  | 'suru'
/** Режим сеанса: чтение (японский → ответ) или письмо (перевод → японский). */
export type StudyMode = 'reading' | 'writing'

/** Какую письменность показывать в изучении. */
export type StudyScript = 'kana' | 'kanji' | 'both'

/** Когда показывать фуригану над кандзи. */
export type FuriganaMode = 'off' | 'button' | 'always'

/** Действие для одинаковых карточек. */
export type DuplicateAction = 'ignore' | 'ask' | 'deny'

/** Когда автоматически озвучивать карточку при перевороте. */
export type TtsAutoplay = 'off' | 'reading' | 'always'
/** Сложность режима письма. */
export type WritingDifficulty = 'normal' | 'hard'
/** Чем измеряется ежедневная цель. */
export type DailyGoalType = 'reviews' | 'minutes'
/** Как часто создавать автоматические резервные копии. */
export type AutoBackupFrequency =
  | 'never'
  | 'on-close'
  | 'daily'
  | 'every-2-days'
  | 'every-3-days'
/** Порядок выдачи новых карточек в колоде. */
export type DeckOrder = 'order' | 'random'
/** Порядок отображения карточек в сессии. */
export type SessionOrder = 'random' | 'deck' | 'new-first' | 'reviews-first'
/** Готовый набор интервалов SRS или свои значения. */
export type SrsPreset = 'soft' | 'standard' | 'intensive' | 'custom'
/** Насколько быстро растёт интервал на повторениях. */
export type SrsGrowth = 'slow' | 'normal' | 'fast'
/** Насколько растёт интервал при оценке «Трудно». */
export type SrsHardGrowth = 'low' | 'normal' | 'high'
/** Дополнительный рост при оценке «Легко». */
export type SrsEasyBonus = 'low' | 'normal' | 'high'
/** Глобальные интервалы SRS. */
export interface SrsSettings {
  preset: SrsPreset
  /** «Снова»: через сколько минут вернуть карточку. */
  againMinutes: number
  /** «Трудно» для новой карточки: через сколько часов. */
  hardHours: number
  /** «Хорошо» для новой карточки: через сколько часов. */
  goodHours: number
  /** «Легко» для новой карточки: через сколько дней. */
  easyDays: number
  /** Максимальный интервал в днях. */
  maxIntervalDays: number
  /** Общий рост интервалов на повторениях. */
  growth: SrsGrowth
  /** Рост при «Трудно» на повторениях. */
  hardGrowth: SrsHardGrowth
  /** Бонус при «Легко» на повторениях. */
  easyBonus: SrsEasyBonus
}
/** Режим изучения колоды: общий из настроек или собственный. */
export type DeckStudyMode = 'global' | StudyMode
/** Письменность японской стороны карточки. */
export type KanaScript = 'hiragana' | 'katakana' | 'mixed'
/** Фильтр по письменности в своих подборках. */
export type KanaScriptFilter = 'hiragana' | 'katakana'

export interface DeckStudySettings {
  /** null — использовать общий лимит новых карточек. */
  newPerDay: number | null
  /** null — без ограничения повторений. */
  reviewLimit: number | null
  /** null — использовать общий размер сессии; 0 — без ограничения. */
  sessionSize: number | null
  /** null — использовать общий порядок отображения. */
  sessionOrder: SessionOrder | null
  order: DeckOrder
  allowNew: boolean
  studyMode: DeckStudyMode
}

export type Route =
  | { name: 'home' }
  | { name: 'decks'; tab?: CardTemplate }
  | { name: 'deck'; deckId: string }
  | { name: 'unknownKanji' }
  | { name: 'cards'; cardId?: string; returnTo?: Route }
  | { name: 'search' }
  | { name: 'texts' }
  | { name: 'problems' }
  | { name: 'kanamap' }
  | { name: 'stats' }
  | { name: 'data' }
  | { name: 'settings' }
  | { name: 'help' }
  | { name: 'helpGuide'; guideId: string }
  | { name: 'ttsHelp'; returnTo?: Route }

export interface SrsState {
  /** Когда карточку нужно повторить (timestamp, мс). 0 — ещё не изучена. */
  due: number
  /** Интервал в днях. */
  interval: number
  ease: number
  reps: number
  lapses: number
  introduced: boolean
  lastReviewed: number | null
  /** Последняя оценка карточки; используется для статусов на «Карте каны». */
  lastRating?: Rating
  /** Время последней ошибки (оценки «Снова»), timestamp. Хранится вместе с прогрессом. */
  lastMistakeAt?: number
}

export interface Card {
  id: string
  deckId: string
  /** Шаблон карточки. Может отличаться от шаблона колоды по умолчанию. */
  template: CardTemplate
  /** Класс глагола для шаблона «Глагол». */
  verbClass?: VerbClass
  /** Ручные правки сгенерированных форм глагола. */
  verbForms?: Partial<Record<VerbFormKey, string>>
  /** Тип прилагательного для шаблона «Прилагательное». */
  adjectiveClass?: AdjectiveClass
  /** Ручные правки сгенерированных форм прилагательного. */
  adjectiveForms?: Partial<Record<AdjectiveFormKey, string>>
  /** Японское слово или знак. */
  front: string
  /** Написание каной, если отличается от front. */
  kanaForm?: string
  /** Написание кандзи или смешанное, если отличается от front. */
  kanjiForm?: string
  /** Чтение (ромадзи или кана). */
  reading: string
  /** Перевод / значение. */
  meaning: string
  /** Пример, подсказка, заметка. */
  note: string
  /** Дословный перевод для карточки-фразы. */
  literal?: string
  /** Ситуация употребления фразы. */
  situation?: string
  /** Ожидаемый ответ собеседника. */
  expectedResponse?: string
  /** Вежливость фразы. */
  politeness?: PhrasePoliteness
  /** Встреченные формы слова, которых нет в стандартном наборе. */
  observedForms?: string[]
  /** Личная мнемоническая ассоциация для запоминания символа. */
  mnemonic: string
  /** Теги карточки для фильтрации и поиска. */
  tags: string[]
  /** Карточка временно исключена из учёбы. */
  suspended?: boolean
  /** Письменность японской стороны: хирагана, катакана или смесь. */
  script?: KanaScript
  /** Чтения иероглифа: кана + транскрипция (для карточек-иероглифов). */
  readings: CardReading[]
  group: CardGroup
  order: number
  srs: SrsState
  createdAt: number
}

/** Пара «слово каной + транскрипция» на обороте карточки-иероглифа. */
export interface CardReading {
  id: string
  kana: string
  transcription: string
  /** Тип чтения: онное, кунное или именное. Может быть неизвестен. */
  type?: KanjiReadingType
}

/** Тип чтения кандзи. */
export type KanjiReadingType = 'on' | 'kun' | 'nanori'

export interface Deck {
  id: string
  name: string
  nameJp: string
  description: string
  accent: string
  builtin: boolean
  /** Системная колода: состав и настройки нельзя менять. */
  system?: boolean
  /** Шаблон новых карточек по умолчанию. */
  defaultTemplate: CardTemplate
  /** Учебные настройки колоды. */
  settings?: DeckStudySettings
  createdAt: number
}

export interface StudyTotals {
  reviews: number
  correct: number
  newCards: number
  ms: number
}

export interface DayStat extends StudyTotals {
  /** Действия с карточками и колодами: создание, правка, перенос, импорт. */
  work?: number
  /** Подмножество счётчиков за режим письма (входит в общие значения выше). */
  writing?: StudyTotals
  /** Подмножество счётчиков за ввод ответа в чтении (входит в общие значения выше). */
  input?: StudyTotals
  /** Новые карточки за день по колодам. */
  newByDeck?: Record<string, number>
  /** Все повторения за день по колодам. */
  reviewByDeck?: Record<string, number>
}

export interface Settings {
  theme: Theme
  newPerDay: number
  /** Какую транскрипцию показывать по умолчанию в поле «Чтение». */
  defaultTranscription: 'romaji' | 'cyrillic'
  /** Последний выбранный режим сеанса. */
  studyMode: StudyMode
  /** Включён ли ввод ответа с клавиатуры в сессиях чтения. */
  readingInput: boolean
  /** Какую письменность показывать в изучении. */
  studyScript: StudyScript
  /** Когда показывать фуригану над кандзи. */
  furigana: FuriganaMode
  /** Показывать фуригану только над неизученными кандзи. */
  furiganaUnknownOnly: boolean
  /** Сложность режима письма. */
  writingDifficulty: WritingDifficulty
  /** Чем измеряется ежедневная цель. */
  dailyGoalType: DailyGoalType
  /** Цель по повторениям в день. */
  dailyReviewGoal: number
  /** Цель по минутам учёбы в день. */
  dailyMinuteGoal: number
  /** Личная цель по общему числу повторений. */
  goalReviews: number
  /** Личная цель по выученным карточкам. */
  goalCards: number
  /** Личная цель по серии дней. */
  goalStreak: number
  /** Сколько карточек проходить за одну сессию; 0 — без ограничения. */
  sessionSize: number
  /** Порядок отображения карточек в сессии. */
  sessionOrder: SessionOrder
  /** Глобальные интервалы SRS. */
  srs: SrsSettings
  /** Показывать формы глаголов на обороте карточки в изучении. */
  studyShowVerbForms: boolean
  /** Показывать формы прилагательных на обороте карточки в изучении. */
  studyShowAdjectiveForms: boolean
  /** Час, с которого начинается новый учебный день (0–12). */
  dayStartHour: number
  /** Автопауза карточки после стольких ошибок; 0 — выключено. */
  leechThreshold: number
  /** URI выбранного голоса озвучки; null — автоматический выбор. */
  ttsVoiceURI: string | null
  /** Скорость озвучки: 0.5–1.5. */
  ttsRate: number
  /** Автоматическая озвучка при перевороте карточки. */
  ttsAutoplay: TtsAutoplay
  /** Что делать с дубликатами карточек. */
  duplicateAction: DuplicateAction
  /** Код языка интерфейса. */
  language: string
  /** Показывать ли знакомство при запуске (первый запуск). */
  onboardingDone: boolean
  /** Тур по приложению пройден или пропущен. */
  tourDone: boolean
  /** Показывать подчёркивания карточек в текстах. */
  textUnderlines: boolean
  /** Показывать пометки к фрагментам текста. */
  textGlossMarks: boolean
  /** Служебная версия миграции шаблонов карточек. */
  cardTemplateMigration: number
  /** Частота автоматических резервных копий. */
  autoBackup: AutoBackupFrequency
  /** Своя папка для автоматических копий; null — стандартная папка приложения. */
  backupFolder: string | null
  /** Сколько дней хранить корзину; 0 - не удалять автоматически. */
  trashRetentionDays: number
}

/** Удалённая карточка, которую можно восстановить. */
export interface TrashCardEntry {
  /** Совпадает с id карточки: одна запись на карточку. */
  id: string
  kind: 'card'
  deletedAt: number
  card: Card
}

export type TrashEntry = TrashCardEntry | TrashTextEntry

/** Связь куска текста с карточками. */
export interface TextMark {
  start: number
  end: number
  cardIds: string[]
  /** Пометка, созданная вручную при создании карточки из текста. */
  manual?: boolean
}

/** Перевод отдельного предложения. */
export interface TextTranslation {
  start: number
  end: number
  text: string
}

/** Пояснение к повторяющемуся фрагменту текста. */
export interface TextGloss {
  /** Исходная форма фрагмента, к которой относилась пометка. */
  term: string
  /** Перевод или значение фрагмента. */
  gloss: string
  /** Словарная лемма, если слово известно словарю. */
  lemma?: string
  /** Часть речи исходной формы по разбору текста. */
  pos?: string
  /** Номер словарной статьи JMdict. */
  entryId?: number
  /** Все статьи, связанные с написанием леммы. */
  variantIds?: number[]
  /** Части речи словарной статьи. */
  kinds?: string[]
}

export interface TextDocument {
  id: string
  title: string
  body: string
  /** Необязательная ссылка на источник текста. */
  source?: string
  /** История, к которой относится текст. */
  storyId?: string
  marks: TextMark[]
  translations: TextTranslation[]
  /** Пометки к повторяющимся фрагментам текста. */
  glosses: TextGloss[]
  createdAt: number
}

/** Удалённый текст, доступный для восстановления. */
export interface TrashTextEntry {
  id: string
  kind: 'text'
  deletedAt: number
  text: TextDocument
}

/** Группа текстов: история. */
export interface TextStory {
  id: string
  title: string
  createdAt: number
}

export interface AppData {
  version: number
  decks: Deck[]
  cards: Card[]
  texts: TextDocument[]
  stories: TextStory[]
  studySets: StudySet[]
  /** Идентификаторы готовых наборов, которые уже установлены один раз. */
  installedPacks: string[]
  /** Удалённые карточки, доступные для восстановления. */
  trash: TrashEntry[]
  history: Record<string, DayStat>
  settings: Settings
  createdAt: number
  /** Незавершённая учебная сессия для кнопки «Продолжить». */
  activeSession?: SavedSession
}

export interface QueueItem {
  cardId: string
  isNew: boolean
}

export type CustomStudyStatus = 'all' | 'overdue' | 'new' | 'mistakes' | 'problems'
export type CustomStudyKind = 'all' | CardTemplate
export type CustomStudyOrder = 'random' | 'deck'

export interface CustomStudyOptions {
  /** 'all' или id конкретной колоды. */
  deckId: string
  status: CustomStudyStatus
  kind: CustomStudyKind
  tag?: string
  /** Только карточки на выбранной письменности. */
  script?: KanaScriptFilter
  /** Только карточки, все знаки которых уже изучены. */
  knownCharsOnly?: boolean
  /** 0 — без ограничения. */
  limit: number
  /** Сколько карточек показывать за одну сессию; 0 — весь набор. */
  sessionSize?: number
  /** Порядок карточек в наборе. */
  order?: CustomStudyOrder
}

export interface SessionStats {
  reviews: number
  correct: number
  newCards: number
  startedAt: number
  inputAttempts: number
  inputCorrect: number
}

export interface SessionMistake {
  cardId: string
  count: number
}

/** План следующей порции своей подборки после перезапуска. */
export interface SessionChunk {
  pool: QueueItem[]
  size: number
  offset: number
}

/** Полный снимок незавершённой сессии на диске. */
export interface SavedSession {
  deckId: string
  /** Очередь подхода, включая уже пройденные карточки до `pos`. */
  items: QueueItem[]
  pos: number
  mode: StudyMode
  title?: string
  custom?: CustomStudyOptions
  /** Сессия слов, в которых встречается этот кандзи. */
  relatedKanji?: string
  stats: SessionStats
  mistakes: SessionMistake[]
  chunk?: SessionChunk
  savedAt: number
}

/** Сохранённая пользовательская подборка. */
export interface StudySet {
  id: string
  name: string
  options: CustomStudyOptions
  createdAt: number
  updatedAt: number
}

/** Снимок изменений одной оценки — позволяет отменить последнюю оценку. */
export interface RatingUndo {
  cardId: string
  srs: SrsState
  suspended: boolean
  autoPaused: boolean
  historyKey: string
  day: DayStat | null
}

interface ImportResult {
  data?: unknown
  path?: string
  error?: string
}

export interface UpdateCheckResult {
  currentVersion?: string
  latestVersion?: string
  releaseUrl?: string
  releaseName?: string
  publishedAt?: string
  error?: string
}

export interface AutoBackupInfo {
  /** Фактическая папка, в которую пишутся автоматические копии. */
  folder: string
  /** Стандартная папка приложения. */
  defaultFolder: string
  isCustom: boolean
  frequency: AutoBackupFrequency
  lastBackupAt: number | null
  lastBackupPath: string | null
  count: number
  retention: number
}

interface AutoBackupResult {
  path?: string
  createdAt?: number
  error?: string
}

export interface KotobaApi {
  load: () => Promise<unknown>
  saveParts: (parts: unknown) => Promise<boolean>
  savePartsSync: (parts: unknown) => boolean
  exportData: (
    data: unknown,
    title?: string,
    filename?: string,
  ) => Promise<string | null>
  /** Сохраняет готовый текст (например, CSV) через диалог файла. */
  exportText?: (
    text: string,
    title?: string,
    filename?: string,
  ) => Promise<string | null>
  importData: (title?: string) => Promise<ImportResult | null>
  openDataFolder: () => Promise<string>
  backupBeforeImport: (data: AppData) => Promise<string>
  openSpeechSettings: () => Promise<boolean>
  checkUpdates: () => Promise<UpdateCheckResult>
  /** Язык, выбранный в установщике; null — не выбран или это не установка. */
  getInstallerLanguage: () => Promise<string | null>
  readClipboardText: () => Promise<string>
  writeClipboardText: (text: string) => Promise<boolean>
  getAutoBackupInfo: (settings?: Settings) => Promise<AutoBackupInfo>
  createAutoBackup: (settings?: Settings) => Promise<AutoBackupResult>
  checkAutoBackup: (settings?: Settings) => Promise<AutoBackupInfo>
  chooseBackupFolder: (title?: string) => Promise<string | null>
  openBackupFolder: (settings?: Settings) => Promise<boolean>
  minimize: () => Promise<void>
  toggleMaximize: () => Promise<void>
  close: () => Promise<void>
}

declare global {
  interface Window {
    kotoba?: KotobaApi
  }
}
