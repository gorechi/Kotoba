import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type {
  QueueItem,
  Route,
  SessionChunk,
  SessionMistake,
  SessionStats,
  StudyMode,
} from './types'
import { StoreProvider, useStore } from './state/store'
import { I18nProvider, useI18n } from './lib/i18n-react'
import { TitleBar } from './components/TitleBar'
import { Sidebar } from './components/Sidebar'
import { Session } from './components/Session'
import { Icon } from './components/Icon'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Onboarding } from './components/Onboarding'
import { ContextMenu } from './components/ContextMenu'
import { TooltipLayer } from './components/TooltipLayer'
import { Tour } from './components/Tour'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { Home } from './pages/Home'

const Decks = lazy(() => import('./pages/Decks').then((module) => ({ default: module.Decks })))
const DeckDetail = lazy(() =>
  import('./pages/Decks').then((module) => ({ default: module.DeckDetail })),
)
const CardBrowser = lazy(() =>
  import('./pages/CardBrowser').then((module) => ({ default: module.CardBrowser })),
)
const SearchResults = lazy(() =>
  import('./pages/SearchResults').then((module) => ({ default: module.SearchResults })),
)
const Stats = lazy(() => import('./pages/Stats').then((module) => ({ default: module.Stats })))
const Data = lazy(() => import('./pages/Data').then((module) => ({ default: module.Data })))
const Settings = lazy(() =>
  import('./pages/Settings').then((module) => ({ default: module.Settings })),
)
const KanaMap = lazy(() =>
  import('./pages/KanaMap').then((module) => ({ default: module.KanaMap })),
)
const Help = lazy(() => import('./pages/Help').then((module) => ({ default: module.Help })))
const HelpGuidePage = lazy(() =>
  import('./pages/HelpGuidePage').then((module) => ({ default: module.HelpGuidePage })),
)
const TtsHelp = lazy(() =>
  import('./pages/TtsHelp').then((module) => ({ default: module.TtsHelp })),
)
const ProblemCards = lazy(() =>
  import('./pages/ProblemCards').then((module) => ({ default: module.ProblemCards })),
)
const Texts = lazy(() => import('./pages/Texts').then((module) => ({ default: module.Texts })))
const UnknownKanji = lazy(() =>
  import('./pages/UnknownKanji').then((module) => ({ default: module.UnknownKanji })),
)
import { effectiveStudyMode, sessionSizeForDeck } from './lib/deck-settings'
import {
  practiceQueue,
  buildBrowseQueue,
  buildStudyQueue,
  limitStudySession,
} from './lib/study'
import {
  buildCustomStudyQueue,
  type CustomStudyOptions,
} from './lib/custom-study'
import {
  setTtsPreferences,
  TTS_ERROR_EVENT,
  warmUpTts,
  type TtsErrorDetail,
  type TtsFailureReason,
} from './lib/tts'
import { checkForUpdates, type UpdateState } from './lib/updates'
import { APP_VERSION } from './lib/version'
import { resolveSavedSession } from './lib/session-restore'
import { buildKanjiWordsQueue } from './lib/kanji-study'
import { KanjiStudyProvider } from './lib/study-launch'
import { TOUR_STEPS } from './lib/tour'
import { preloadPosDictionary } from './lib/analysis'

const TTS_NOTICE_KEY: Record<TtsFailureReason, string> = {
  unsupported: 'tts.unsupported',
  'missing-voice': 'tts.missingVoice',
  error: 'tts.error',
}

function PageLoader() {
  const { t } = useI18n()
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <span className="page-loading-dot" aria-hidden="true" />
      {t('common.loading')}
    </div>
  )
}

interface TtsNotice {
  reason: TtsFailureReason
  message: string
}

interface RunningSession {
  deckId: string
  items: QueueItem[]
  mode: StudyMode
  title?: string
  custom?: CustomStudyOptions
  relatedKanji?: string
  browse?: boolean
  chunk?: SessionChunk
  /** Точка восстановления сохранённой сессии. */
  initialPos?: number
  initialStats?: SessionStats
  initialMistakes?: SessionMistake[]
}

function Shell() {
  const {
    data,
    loadIssues,
    clearLoadIssues,
    saveState,
    retrySave,
    flush,
    setSettings,
    setActiveSession,
  } = useStore()
  const { t } = useI18n()
  const [route, setRoute] = useState<Route>({ name: 'home' })
  const [session, setSession] = useState<RunningSession | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocus, setSearchFocus] = useState(0)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [tour, setTour] = useState<'welcome' | 'running' | null>(null)
  const [tourStep, setTourStep] = useState(0)
  const tourOfferedRef = useRef(false)
  const [ttsNotice, setTtsNotice] = useState<TtsNotice | null>(null)
  const [updateState, setUpdateState] = useState<UpdateState>({
    status: 'idle',
    currentVersion: APP_VERSION,
  })
  const [updateChecking, setUpdateChecking] = useState(false)
  const updateCheckedRef = useRef(false)
  const mainRef = useRef<HTMLElement>(null)

  const checkUpdates = useCallback(async (force = false) => {
    setUpdateChecking(true)
    setUpdateState((previous) => ({ ...previous, status: 'checking' }))
    const result = await checkForUpdates({ force })
    setUpdateState(result)
    setUpdateChecking(false)
  }, [])

  useEffect(() => {
    if (updateCheckedRef.current) return
    updateCheckedRef.current = true
    void checkUpdates()
  }, [checkUpdates])

  useEffect(() => {
    warmUpTts()
  }, [])

  useEffect(() => {
    const start = () => {
      void preloadPosDictionary().catch(() => {})
    }
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void) => number
      cancelIdleCallback?: (id: number) => void
    }
    if (idleWindow.requestIdleCallback) {
      const id = idleWindow.requestIdleCallback(start)
      return () => idleWindow.cancelIdleCallback?.(id)
    }
    const id = window.setTimeout(start, 500)
    return () => window.clearTimeout(id)
  }, [])

  useEffect(() => {
    if (!data.settings.onboardingDone || data.settings.tourDone) return
    if (tourOfferedRef.current) return
    tourOfferedRef.current = true
    setTour('welcome')
  }, [data.settings.onboardingDone, data.settings.tourDone])

  useEffect(() => {
    setTtsPreferences({
      voiceURI: data.settings.ttsVoiceURI,
      rate: data.settings.ttsRate,
    })
  }, [data.settings.ttsRate, data.settings.ttsVoiceURI])

  useEffect(() => {
    const onTtsError = (event: Event) => {
      const detail = (event as CustomEvent<TtsErrorDetail>).detail
      if (!detail?.reason) return
      setTtsNotice({
        reason: detail.reason,
        message: t(TTS_NOTICE_KEY[detail.reason] ?? 'tts.error'),
      })
    }
    window.addEventListener(TTS_ERROR_EVENT, onTtsError)
    return () => window.removeEventListener(TTS_ERROR_EVENT, onTtsError)
  }, [t])

  useEffect(() => {
    // Инструкцию по установке голоса пользователь должен успеть прочитать,
    // поэтому это уведомление не скрывается само.
    if (!ttsNotice || ttsNotice.reason === 'missing-voice') return
    const timer = window.setTimeout(() => setTtsNotice(null), 10_000)
    return () => window.clearTimeout(timer)
  }, [ttsNotice])

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [route])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (tour) return
      const target = event.target as HTMLElement | null
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (!session) {
          setShortcutsOpen(false)
          setSearchFocus(Date.now())
        }
        return
      }

      if (typing || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === '?') {
        event.preventDefault()
        setShortcutsOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [session, tour])

  const navigate = (next: Route) => {
    setShortcutsOpen(false)
    setSession(null)
    setSearchQuery('')
    setRoute(next)
  }

  const changeSearch = (query: string) => {
    setSearchQuery(query)
    if (query.trim() && route.name !== 'search') setRoute({ name: 'search' })
  }

  const showTourStep = (index: number) => {
    const step = TOUR_STEPS[index]
    if (!step) return
    setTourStep(index)
    setShortcutsOpen(false)
    setSession(null)
    if (step.route) setRoute(step.route)
  }

  const startTour = () => {
    setTour('running')
    showTourStep(0)
  }

  const nextTourStep = () => {
    if (tourStep + 1 >= TOUR_STEPS.length) {
      setTourStep(TOUR_STEPS.length)
      return
    }
    showTourStep(tourStep + 1)
  }

  const backTourStep = () => {
    if (tourStep <= 0) return
    showTourStep(tourStep - 1)
  }

  const closeTour = () => {
    setSettings({ tourDone: true })
    setTour(null)
    setTourStep(0)
    setRoute({ name: 'home' })
  }

  const openTour = () => {
    setShortcutsOpen(false)
    setTour('welcome')
  }

  const closeSession = useCallback(async () => {
    // Перед выходом из подхода фиксируем отложенную пачку прогресса.
    await flush()
    setSession(null)
  }, [flush])

  const openTtsHelp = () => {
    setTtsNotice(null)
    navigate({ name: 'ttsHelp' })
  }

  const startStudy = (deckId: string) => {
    const now = Date.now()
    const deck = deckId === 'all' ? undefined : data.decks.find((item) => item.id === deckId)
    let items = buildStudyQueue(
      data.cards,
      data.decks,
      deckId,
      data.history,
      data.settings,
      now,
    )
    if (!items.length) items = practiceQueue(data.cards, deckId)
    items = limitStudySession(items, sessionSizeForDeck(deck, data.settings))
    if (!items.length) return
    setSession({
      deckId,
      items,
      mode: effectiveStudyMode(deck, data.settings.studyMode),
    })
  }

  const startCustomStudy = (options: CustomStudyOptions, title: string): boolean => {
    const pool = buildCustomStudyQueue(data.cards, data.decks, options, Date.now())
    if (!pool.length) return false
    const size = options.sessionSize ?? 0
    const chunked = size > 0 && pool.length > size
    const items = chunked ? pool.slice(0, size) : pool
    const deck =
      options.deckId === 'all'
        ? undefined
        : data.decks.find((item) => item.id === options.deckId)
    setSession({
      deckId: options.deckId,
      items,
      mode: effectiveStudyMode(deck, data.settings.studyMode),
      title,
      custom: options,
      ...(chunked ? { chunk: { pool, size, offset: size } } : {}),
    })
    return true
  }

  const startBrowse = (deckId: string) => {
    const items = buildBrowseQueue(data.cards, deckId)
    if (!items.length) return
    setSession({
      deckId,
      items,
      mode: 'reading',
      browse: true,
    })
  }

  const startBrowseCustom = (
    options: CustomStudyOptions,
    title: string,
  ): boolean => {
    const items = buildCustomStudyQueue(data.cards, data.decks, options, Date.now())
    if (!items.length) return false
    setSession({
      deckId: options.deckId,
      items,
      mode: 'reading',
      title,
      browse: true,
    })
    return true
  }

  const startKanjiWordsStudy = useCallback(
    (kanji: string, mode: StudyMode): boolean => {
      const value = kanji.trim()
      const items = buildKanjiWordsQueue(data.cards, value)
      if (!items.length) return false
      setSession({
        deckId: 'all',
        items,
        mode,
        title: t('kanjiForm.studyTitle', { kanji: value }),
        relatedKanji: value,
      })
      return true
    },
    [data.cards, t],
  )

  const resumeSavedSession = useCallback(() => {
    const saved = resolveSavedSession(data.activeSession, data.cards, data.decks)
    if (!saved) return
    setSession({
      deckId: saved.deckId,
      items: saved.items,
      mode: saved.mode,
      initialPos: saved.pos,
      initialStats: saved.stats,
      initialMistakes: saved.mistakes,
      ...(saved.title ? { title: saved.title } : {}),
      ...(saved.custom ? { custom: saved.custom } : {}),
      ...(saved.relatedKanji ? { relatedKanji: saved.relatedKanji } : {}),
      ...(saved.chunk ? { chunk: saved.chunk } : {}),
    })
  }, [data.activeSession, data.cards, data.decks])

  const partsLabel = (kinds: string[]) => {
    const seen = new Set<string>()
    return loadIssues
      .filter((issue) => kinds.includes(issue.kind))
      .map((issue) => t(`recovery.part.${issue.part}`))
      .filter((label) => {
        if (seen.has(label)) return false
        seen.add(label)
        return true
      })
      .join(', ')
  }

  const recoveredParts = partsLabel(['recovered'])
  const corruptParts = partsLabel(['corrupt', 'load-error'])
  const missingParts = partsLabel(['missing'])
  const loadNotice = recoveredParts
    ? t('recovery.recoveredNotice', { parts: recoveredParts })
    : corruptParts
      ? t('recovery.corruptNotice', { parts: corruptParts })
      : missingParts
        ? t('recovery.missingNotice', { parts: missingParts })
        : null

  const finishOnboarding = () => {
    setSettings({ onboardingDone: true })
  }

  if (!data.settings.onboardingDone) {
    return (
      <div className="onboarding-app">
        <TitleBar />
        <Onboarding onFinish={finishOnboarding} />
      </div>
    )
  }

  return (
    <KanjiStudyProvider value={startKanjiWordsStudy}>
      <>
      {loadNotice && saveState.status !== 'error' && (
        <div className="app-banner" role="status">
          <Icon name="alert" size={16} />
          <span>{loadNotice}</span>
          <button
            type="button"
            className="app-banner-close"
            onClick={clearLoadIssues}
            aria-label={t('common.close')}
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
      {saveState.status === 'error' && (
        <div className="app-banner app-banner--error" role="alert">
          <Icon name="alert" size={16} />
          <span>{t('save.errorText')}</span>
          <button type="button" className="app-banner-action" onClick={retrySave}>
            <Icon name="rotate" size={14} />
            {t('save.retry')}
          </button>
        </div>
      )}
      <div className="app">
        <TitleBar />
      {session ? (
        <Session
          key={`${session.browse ? 'browse-' : ''}${session.deckId}-${session.mode}-${session.items[0]?.cardId ?? 'empty'}`}
          deckId={session.deckId}
          items={session.items}
          mode={session.mode}
          title={session.title}
          custom={session.custom}
          relatedKanji={session.relatedKanji}
          browse={session.browse}
          restartItems={() => {
            if (session.relatedKanji) {
              return buildKanjiWordsQueue(data.cards, session.relatedKanji)
            }
            if (session.custom) {
              return buildCustomStudyQueue(
                data.cards,
                data.decks,
                session.custom as CustomStudyOptions,
                Date.now(),
              )
            }
            const now = Date.now()
            const deck =
              session.deckId === 'all'
                ? undefined
                : data.decks.find((item) => item.id === session.deckId)
            let items = buildStudyQueue(
              data.cards,
              data.decks,
              session.deckId,
              data.history,
              data.settings,
              now,
            )
            if (!items.length) items = practiceQueue(data.cards, session.deckId)
            return limitStudySession(items, sessionSizeForDeck(deck, data.settings))
          }}
          onSnapshot={setActiveSession}
          chunk={session.chunk}
          initialPos={session.initialPos}
          initialStats={session.initialStats}
          initialMistakes={session.initialMistakes}
          onClose={() => void closeSession()}
        />
      ) : (
        <div className="app-body">
          <Sidebar
            route={route}
            onNavigate={navigate}
            searchQuery={searchQuery}
            onSearch={changeSearch}
            searchFocus={searchFocus}
            forceExpanded={tour !== null}
          />
          <main className="main" ref={mainRef} data-tour="content">
            <Suspense fallback={<PageLoader />}>
            {route.name === 'home' && (
              <Home
                onNavigate={navigate}
                onStudy={startStudy}
                onCustomStudy={startCustomStudy}
                onBrowseCustom={startBrowseCustom}
                onContinueSession={resumeSavedSession}
              />
            )}
            {route.name === 'decks' && (
              <Decks
                tab={route.tab}
                onNavigate={navigate}
                onStudy={startStudy}
              />
            )}
            {route.name === 'unknownKanji' && <UnknownKanji onNavigate={navigate} />}
            {route.name === 'cards' && (
              <CardBrowser
                focusCardId={route.cardId}
                onCloseFocus={route.returnTo ? () => navigate(route.returnTo!) : undefined}
              />
            )}
            {route.name === 'search' && (
              <SearchResults key={searchQuery} query={searchQuery} />
            )}
            {route.name === 'texts' && <Texts />}
            {route.name === 'problems' && (
              <ProblemCards
                onStudy={() =>
                  startCustomStudy(
                    {
                      deckId: 'all',
                      status: 'problems',
                      kind: 'all',
                      limit: 0,
                      sessionSize: data.settings.sessionSize,
                    },
                    t('problemCards.studyTitle'),
                  )
                }
                onOpenCard={(cardId) =>
                  navigate({ name: 'cards', cardId, returnTo: { name: 'problems' } })
                }
              />
            )}
            {route.name === 'deck' && (
              <DeckDetail
                deckId={route.deckId}
                onNavigate={navigate}
                onStudy={startStudy}
                onBrowse={startBrowse}
              />
            )}
            {route.name === 'stats' && <Stats />}
            {route.name === 'data' && <Data />}
            {route.name === 'settings' && (
              <Settings
                onStartTour={openTour}
                onOpenTtsHelp={() =>
                  navigate({ name: 'ttsHelp', returnTo: { name: 'settings' } })
                }
                update={updateState}
                updateChecking={updateChecking}
                onCheckUpdates={() => void checkUpdates(true)}
              />
            )}
            {route.name === 'help' && (
              <Help
                onStartTour={openTour}
                onOpenTtsHelp={() => navigate({ name: 'ttsHelp' })}
                onOpenGuide={(guideId) => navigate({ name: 'helpGuide', guideId })}
              />
            )}
            {route.name === 'helpGuide' && (
              <HelpGuidePage
                guideId={route.guideId}
                onBack={() => navigate({ name: 'help' })}
                onNavigate={navigate}
              />
            )}
            {route.name === 'ttsHelp' && (
              <TtsHelp onBack={() => navigate(route.returnTo ?? { name: 'help' })} />
            )}
            {route.name === 'kanamap' && (
              <KanaMap
                onStudyCard={(cardId, deckId) => {
                  const card = data.cards.find((c) => c.id === cardId)
                  const items = [{ cardId, isNew: !card?.srs.introduced }]
                  if (!items.length) return
                  // Мини-сессия использует режим, выбранный на самой «Карте каны».
                  setSession({
                    deckId,
                    items,
                    mode: data.settings.studyMode,
                  })
                }}
              />
            )}
            </Suspense>
          </main>
        </div>
      )}
      </div>
      {shortcutsOpen && <ShortcutsDialog onClose={() => setShortcutsOpen(false)} />}
      {tour && (
        <Tour
          stage={tour}
          stepIndex={tourStep}
          onStart={startTour}
          onNext={nextTourStep}
          onBack={backTourStep}
          onSkip={closeTour}
          onFinish={closeTour}
        />
      )}
      {ttsNotice && (
        <div className="app-toast" role="status">
          <Icon name="speaker" size={16} />
          <div className="app-toast-body">
            <span className="app-toast-text">{ttsNotice.message}</span>
            {ttsNotice.reason === 'missing-voice' && (
              <button type="button" className="app-toast-link" onClick={openTtsHelp}>
                {t('tts.openHelp')}
                <Icon name="chevron-right" size={14} />
              </button>
            )}
          </div>
          <button
            type="button"
            className="app-toast-close"
            onClick={() => setTtsNotice(null)}
            aria-label={t('tts.dismiss')}
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
      </>
    </KanjiStudyProvider>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <I18nProvider>
          <Shell />
          <ContextMenu />
          <TooltipLayer />
        </I18nProvider>
      </StoreProvider>
    </ErrorBoundary>
  )
}
