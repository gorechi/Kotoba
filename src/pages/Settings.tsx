import { useEffect, useState, type KeyboardEvent } from 'react'
import type {
  FuriganaMode,
  SessionOrder,
  StudyScript,
  Theme,
  TtsAutoplay,
} from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { APP_VERSION } from '../lib/version'
import type { UpdateState } from '../lib/updates'
import { SESSION_ORDER_OPTIONS } from '../lib/session-order'
import { getJapaneseVoices, speakJa } from '../lib/tts'
import { MAX_TRASH_RETENTION_DAYS, pruneTrash } from '../lib/trash'
import { Icon, type IconName } from '../components/Icon'
import { NumberInput } from '../components/NumberInput'
import { Select } from '../components/Select'
import { DuplicateActionSettings } from '../components/DuplicateActionSettings'
import { SrsSettings } from '../components/SrsSettings'

const THEMES: { value: Theme; labelKey: string; icon: IconName }[] = [
  { value: 'light', labelKey: 'settings.themeLight', icon: 'sun' },
  { value: 'dark', labelKey: 'settings.themeDark', icon: 'moon' },
  { value: 'system', labelKey: 'settings.themeSystem', icon: 'monitor' },
]

const STUDY_SCRIPTS: { value: StudyScript; labelKey: string }[] = [
  { value: 'kana', labelKey: 'settings.studyScriptKana' },
  { value: 'kanji', labelKey: 'settings.studyScriptKanji' },
  { value: 'both', labelKey: 'settings.studyScriptBoth' },
]

const FURIGANA_MODES: { value: FuriganaMode; labelKey: string }[] = [
  { value: 'off', labelKey: 'settings.furiganaOff' },
  { value: 'button', labelKey: 'settings.furiganaButton' },
  { value: 'always', labelKey: 'settings.furiganaAlways' },
]

type SettingsTab = 'app' | 'learning' | 'cards'

const SETTINGS_TABS: { id: SettingsTab; labelKey: string }[] = [
  { id: 'app', labelKey: 'settings.tabApp' },
  { id: 'learning', labelKey: 'settings.tabLearning' },
  { id: 'cards', labelKey: 'settings.tabCards' },
]

interface SettingsProps {
  onStartTour: () => void
  onOpenTtsHelp: () => void
  update: UpdateState
  updateChecking: boolean
  onCheckUpdates: () => void
}

export function Settings({
  onStartTour,
  onOpenTtsHelp,
  update,
  updateChecking,
  onCheckUpdates,
}: SettingsProps) {
  const { data, setSettings, update: updateData } = useStore()
  const { t, locale, locales, language, setLanguage } = useI18n()
  const [tab, setTab] = useState<SettingsTab>('app')
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [voicesLoaded, setVoicesLoaded] = useState(false)

  useEffect(() => {
    let active = true
    const refresh = () => {
      void getJapaneseVoices()
        .then((next) => {
          if (active) setVoices(next)
        })
        .finally(() => {
          if (active) setVoicesLoaded(true)
        })
    }
    refresh()
    // Windows иногда отдаёт голоса уже после открытия настроек.
    const synth = window.speechSynthesis
    synth?.addEventListener('voiceschanged', refresh)
    return () => {
      active = false
      synth?.removeEventListener('voiceschanged', refresh)
    }
  }, [])

  const voiceId = (voice: SpeechSynthesisVoice) => voice.voiceURI || voice.name
  const selectedVoice =
    data.settings.ttsVoiceURI &&
    voices.some((voice) => voiceId(voice) === data.settings.ttsVoiceURI)
      ? data.settings.ttsVoiceURI
      : ''
  const rateLabel = new Intl.NumberFormat(locale.intl, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(data.settings.ttsRate)

  const changeNewPerDay = (delta: number) => {
    setSettings({ newPerDay: Math.min(50, Math.max(1, data.settings.newPerDay + delta)) })
  }

  const dailyGoalValue =
    data.settings.dailyGoalType === 'minutes'
      ? data.settings.dailyMinuteGoal
      : data.settings.dailyReviewGoal

  const changeDailyGoal = (direction: -1 | 1) => {
    if (data.settings.dailyGoalType === 'minutes') {
      setSettings({
        dailyMinuteGoal: Math.min(
          180,
          Math.max(5, data.settings.dailyMinuteGoal + direction * 5),
        ),
      })
      return
    }
    setSettings({
      dailyReviewGoal: Math.min(
        200,
        Math.max(1, data.settings.dailyReviewGoal + direction),
      ),
    })
  }

  const bumpGoal = (
    key: 'goalReviews' | 'goalCards' | 'goalStreak',
    delta: number,
    min: number,
    max: number,
  ) => {
    const value = Math.min(max, Math.max(min, data.settings[key] + delta))
    if (key === 'goalReviews') setSettings({ goalReviews: value })
    else if (key === 'goalCards') setSettings({ goalCards: value })
    else setSettings({ goalStreak: value })
  }

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const direction = event.key === 'ArrowRight' ? 1 : -1
    const nextIndex = (index + direction + SETTINGS_TABS.length) % SETTINGS_TABS.length
    const next = SETTINGS_TABS[nextIndex]
    setTab(next.id)
    const buttons = event.currentTarget.parentElement?.querySelectorAll('button')
    buttons?.[nextIndex]?.focus()
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">{t('settings.eyebrow')}</div>
          <h1>{t('settings.title')}</h1>
          <p className="page-sub">{t('settings.subtitle')}</p>
        </div>
      </header>

      <div
        className="segmented settings-tabs"
        role="tablist"
        aria-label={t('settings.tabsAria')}
      >
        {SETTINGS_TABS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`settings-tab-button-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls="settings-tabpanel"
            tabIndex={tab === item.id ? 0 : -1}
            className={tab === item.id ? 'active' : ''}
            onClick={() => setTab(item.id)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
          >
            {t(item.labelKey)}
          </button>
        ))}
      </div>

      <div
        className="settings-grid"
        data-settings-tab={tab}
        role="tabpanel"
        id="settings-tabpanel"
        aria-labelledby={`settings-tab-button-${tab}`}
      >
        <section className="panel panel-wide update-panel settings-tab settings-tab--app">
          <div className="panel-head">
            <div>
              <h2>{t('settings.updates')}</h2>
              <p>{t('settings.updatesSub')}</p>
            </div>
            {update.status === 'available' && (
              <span className="update-badge">
                <Icon name="download" size={12} />
                {t('settings.updateAvailableBadge')}
              </span>
            )}
          </div>

          <div className="update-row">
            <div className="update-copy">
              {update.status === 'available' ? (
                <>
                  <strong>
                    {t('settings.updateAvailableTitle', {
                      version: update.latestVersion ?? '',
                    })}
                  </strong>
                  <span>
                    {t('settings.updateAvailableText', {
                      current: update.currentVersion,
                    })}
                  </span>
                </>
              ) : update.status === 'current' ? (
                <>
                  <strong>{t('settings.updateCurrentTitle')}</strong>
                  <span>
                    {t('settings.updateCurrentText', {
                      version: update.currentVersion,
                    })}
                  </span>
                </>
              ) : update.status === 'error' ? (
                <>
                  <strong>{t('settings.updateErrorTitle')}</strong>
                  <span>{t('settings.updateErrorText')}</span>
                </>
              ) : (
                <>
                  <strong>
                    {updateChecking
                      ? t('settings.updateChecking')
                      : t('settings.updateIdleTitle')}
                  </strong>
                  <span>{t('settings.updateIdleText')}</span>
                </>
              )}
            </div>

            <div className="update-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={onCheckUpdates}
                disabled={updateChecking}
              >
                <Icon name="rotate" size={16} />
                {updateChecking
                  ? t('settings.updateCheckingShort')
                  : t('settings.updateCheck')}
              </button>
              {update.status === 'available' && update.releaseUrl && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    window.open(update.releaseUrl, '_blank', 'noopener,noreferrer')
                  }
                >
                  <Icon name="download" size={16} />
                  {t('settings.updateDownload')}
                </button>
              )}
            </div>
          </div>

          {update.status === 'available' && (
            <p className="hint">{t('settings.updateHint')}</p>
          )}
        </section>

        <section className="panel panel-wide settings-tab settings-tab--learning">
          <div className="panel-head">
            <div>
              <h2>{t('settings.goals')}</h2>
              <p>{t('settings.goalsSub')}</p>
            </div>
          </div>

          <div className="goal-type-row">
            <span className="goal-type-label">{t('settings.dailyGoal')}</span>
            <div className="segmented">
              <button
                className={data.settings.dailyGoalType === 'reviews' ? 'active' : ''}
                onClick={() => setSettings({ dailyGoalType: 'reviews' })}
              >
                {t('settings.dailyGoalReviews')}
              </button>
              <button
                className={data.settings.dailyGoalType === 'minutes' ? 'active' : ''}
                onClick={() => setSettings({ dailyGoalType: 'minutes' })}
              >
                {t('settings.dailyGoalMinutes')}
              </button>
            </div>
          </div>

          <div className="goal-row">
            <div className="goal-value">
              <strong>{dailyGoalValue}</strong>
              <span>
                {data.settings.dailyGoalType === 'minutes'
                  ? t('settings.minutesPerDay')
                  : t('settings.reviewsPerDay')}
              </span>
            </div>
            <div className="stepper">
              <button onClick={() => changeDailyGoal(-1)} aria-label={t('settings.lessAria')}>
                <Icon name="minus" size={16} />
              </button>
              <button onClick={() => changeDailyGoal(1)} aria-label={t('settings.moreAria')}>
                <Icon name="plus" size={16} />
              </button>
            </div>
          </div>

          <div className="goal-settings">
            <div className="goal-setting-row">
              <span>{t('settings.goalReviews')}</span>
              <div className="goal-setting-control">
                <strong>{data.settings.goalReviews}</strong>
                <div className="stepper small">
                  <button
                    onClick={() => bumpGoal('goalReviews', -100, 100, 1_000_000)}
                    aria-label={t('settings.lessAria')}
                  >
                    <Icon name="minus" size={14} />
                  </button>
                  <button
                    onClick={() => bumpGoal('goalReviews', 100, 100, 1_000_000)}
                    aria-label={t('settings.moreAria')}
                  >
                    <Icon name="plus" size={14} />
                  </button>
                </div>
              </div>
            </div>

            <div className="goal-setting-row">
              <span>{t('settings.goalCards')}</span>
              <div className="goal-setting-control">
                <strong>{data.settings.goalCards}</strong>
                <div className="stepper small">
                  <button
                    onClick={() => bumpGoal('goalCards', -10, 10, 100_000)}
                    aria-label={t('settings.lessAria')}
                  >
                    <Icon name="minus" size={14} />
                  </button>
                  <button
                    onClick={() => bumpGoal('goalCards', 10, 10, 100_000)}
                    aria-label={t('settings.moreAria')}
                  >
                    <Icon name="plus" size={14} />
                  </button>
                </div>
              </div>
            </div>

            <div className="goal-setting-row">
              <span>{t('settings.goalStreak')}</span>
              <div className="goal-setting-control">
                <strong>{data.settings.goalStreak}</strong>
                <div className="stepper small">
                  <button
                    onClick={() => bumpGoal('goalStreak', -1, 1, 10_000)}
                    aria-label={t('settings.lessAria')}
                  >
                    <Icon name="minus" size={14} />
                  </button>
                  <button
                    onClick={() => bumpGoal('goalStreak', 1, 1, 10_000)}
                    aria-label={t('settings.moreAria')}
                  >
                    <Icon name="plus" size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="field">
            <label htmlFor="settings-day-start">{t('settings.dayStart')}</label>
            <Select
              id="settings-day-start"
              value={String(data.settings.dayStartHour)}
              onChange={(event) =>
                setSettings({ dayStartHour: Number(event.target.value) })
              }
              aria-label={t('settings.dayStartAria')}
            >
              {Array.from({ length: 13 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {`${String(hour).padStart(2, '0')}:00`}
                </option>
              ))}
            </Select>
          </div>
          <p className="hint">{t('settings.dayStartHint')}</p>
          <p className="hint">{t('settings.goalsHint')}</p>
        </section>

        <section className="panel panel-wide settings-tab settings-tab--learning">
          <div className="panel-head">
            <div>
              <h2>{t('settings.srsTitle')}</h2>
              <p>{t('settings.srsSub')}</p>
            </div>
          </div>
          <SrsSettings
            value={data.settings.srs}
            onChange={(srs) => setSettings({ srs })}
          />
        </section>

        <section className="panel settings-tab settings-tab--learning">
          <div className="panel-head">
            <div>
              <h2>{t('settings.writingMode')}</h2>
              <p>{t('settings.writingModeSub')}</p>
            </div>
          </div>
          <div className="segmented">
            <button
              className={data.settings.writingDifficulty === 'normal' ? 'active' : ''}
              onClick={() => setSettings({ writingDifficulty: 'normal' })}
            >
              {t('settings.writingNormal')}
            </button>
            <button
              className={data.settings.writingDifficulty === 'hard' ? 'active' : ''}
              onClick={() => setSettings({ writingDifficulty: 'hard' })}
            >
              {t('settings.writingHard')}
            </button>
          </div>
          <p className="hint">{t('settings.writingModeHint')}</p>
        </section>

        <section className="panel settings-tab settings-tab--cards">
          <div className="panel-head">
            <div>
              <h2>{t('settings.duplicatesTitle')}</h2>
              <p>{t('settings.duplicatesSub')}</p>
            </div>
          </div>
          <DuplicateActionSettings
            value={data.settings.duplicateAction}
            onChange={(duplicateAction) => setSettings({ duplicateAction })}
          />
        </section>

        <section className="panel settings-tab settings-tab--app">
          <div className="panel-head">
            <div>
              <h2>
                {t('settings.language')}
                {language !== 'en' && (
                  <span className="panel-title-note">
                    {' '}
                    {/* Always English: a wayfinding hint for users who don't know the current language. */}
                    (Language)
                  </span>
                )}
              </h2>
              <p>{t('settings.languageSub')}</p>
            </div>
          </div>
          <div className="field">
            <Select
              id="settings-language"
              aria-label={t('settings.languageAria')}
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              {locales.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="settings-replay">
            <div>
              <strong>{t('settings.tour')}</strong>
              <span>{t('settings.tourHint')}</span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={onStartTour}
            >
              <Icon name="sparkles" size={15} />
              {t('settings.tourAction')}
            </button>
          </div>

          <div className="settings-replay">
            <div>
              <strong>{t('settings.replayOnboarding')}</strong>
              <span>{t('settings.replayOnboardingHint')}</span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => setSettings({ onboardingDone: false })}
            >
              <Icon name="sparkles" size={15} />
              {t('settings.replayOnboardingAction')}
            </button>
          </div>
        </section>

        <section className="panel settings-tab settings-tab--learning">
          <div className="panel-head">
            <div>
              <h2>{t('settings.pace')}</h2>
              <p>{t('settings.paceSub')}</p>
            </div>
          </div>

          <div className="goal-row">
            <div className="goal-value">
              <strong>{data.settings.newPerDay}</strong>
              <span>{t('settings.newPerDayUnit')}</span>
            </div>
            <div className="stepper">
              <button onClick={() => changeNewPerDay(-1)} aria-label={t('settings.lessAria')}>
                <Icon name="minus" size={16} />
              </button>
              <button onClick={() => changeNewPerDay(1)} aria-label={t('settings.moreAria')}>
                <Icon name="plus" size={16} />
              </button>
            </div>
          </div>

          <input
            className="range"
            type="range"
            min={1}
            max={50}
            value={data.settings.newPerDay}
            onChange={(event) => setSettings({ newPerDay: Number(event.target.value) })}
            aria-label={t('settings.newPerDayAria')}
          />
          <div className="range-scale">
            <span>1</span>
            <span>50</span>
          </div>
          <p className="hint">{t('settings.paceHint')}</p>
        </section>

        <section className="panel settings-tab settings-tab--learning">
          <div className="panel-head">
            <div>
              <h2>{t('settings.session')}</h2>
              <p>{t('settings.sessionSub')}</p>
            </div>
          </div>

          <div className="field">
            <label htmlFor="settings-session-order">{t('settings.sessionOrder')}</label>
            <Select
              id="settings-session-order"
              value={data.settings.sessionOrder}
              onChange={(event) =>
                setSettings({ sessionOrder: event.target.value as SessionOrder })
              }
            >
              {SESSION_ORDER_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {t(item.labelKey)}
                </option>
              ))}
            </Select>
          </div>

          <div className="field">
            <label htmlFor="settings-session-size">{t('settings.sessionSize')}</label>
            <NumberInput
              id="settings-session-size"
              min={0}
              max={500}
              value={data.settings.sessionSize}
              onChange={(sessionSize) => setSettings({ sessionSize })}
              aria-label={t('settings.sessionSizeAria')}
            />
          </div>
          <p className="hint">{t('settings.sessionHint')}</p>
        </section>

        <section className="panel settings-tab settings-tab--cards">
          <div className="panel-head">
            <div>
              <h2>{t('settings.cardForms')}</h2>
              <p>{t('settings.cardFormsSub')}</p>
            </div>
          </div>

          <div className="settings-checks">
            <label className="settings-check">
              <input
                type="checkbox"
                checked={data.settings.studyShowVerbForms}
                onChange={(event) =>
                  setSettings({ studyShowVerbForms: event.target.checked })
                }
              />
              <span>{t('settings.cardFormsVerbs')}</span>
            </label>
            <label className="settings-check">
              <input
                type="checkbox"
                checked={data.settings.studyShowAdjectiveForms}
                onChange={(event) =>
                  setSettings({ studyShowAdjectiveForms: event.target.checked })
                }
              />
              <span>{t('settings.cardFormsAdjectives')}</span>
            </label>
          </div>
          <p className="hint">{t('settings.cardFormsHint')}</p>
        </section>

        <section className="panel settings-tab settings-tab--learning">
          <div className="panel-head">
            <div>
              <h2>{t('settings.studyScript')}</h2>
              <p>{t('settings.studyScriptSub')}</p>
            </div>
          </div>
          <div className="segmented">
            {STUDY_SCRIPTS.map((item) => (
              <button
                key={item.value}
                className={
                  data.settings.studyScript === item.value ? 'active' : ''
                }
                onClick={() => setSettings({ studyScript: item.value })}
              >
                {t(item.labelKey)}
              </button>
            ))}
          </div>
          <p className="hint">{t('settings.studyScriptHint')}</p>
        </section>

        <section className="panel settings-tab settings-tab--learning">
          <div className="panel-head">
            <div>
              <h2>{t('settings.furigana')}</h2>
              <p>{t('settings.furiganaSub')}</p>
            </div>
          </div>
          <div className="segmented">
            {FURIGANA_MODES.map((item) => (
              <button
                key={item.value}
                className={
                  data.settings.furigana === item.value ? 'active' : ''
                }
                aria-pressed={data.settings.furigana === item.value}
                onClick={() => setSettings({ furigana: item.value })}
              >
                {t(item.labelKey)}
              </button>
            ))}
          </div>
          <p className="hint">{t('settings.furiganaHint')}</p>
          <label className="settings-check furigana-unknown-only">
            <input
              type="checkbox"
              checked={data.settings.furiganaUnknownOnly === true}
              onChange={(event) =>
                setSettings({ furiganaUnknownOnly: event.target.checked })
              }
            />
            <span>{t('settings.furiganaUnknownOnly')}</span>
          </label>
          <p className="hint">{t('settings.furiganaUnknownOnlyHint')}</p>
        </section>

        <section className="panel settings-tab settings-tab--cards">
          <div className="panel-head">
            <div>
              <h2>{t('settings.transcription')}</h2>
              <p>{t('settings.transcriptionSub')}</p>
            </div>
          </div>
          <div className="segmented">
            <button
              className={data.settings.defaultTranscription === 'romaji' ? 'active' : ''}
              onClick={() => setSettings({ defaultTranscription: 'romaji' })}
            >
              {t('settings.transcriptionRomaji')}
            </button>
            <button
              className={data.settings.defaultTranscription === 'cyrillic' ? 'active' : ''}
              onClick={() => setSettings({ defaultTranscription: 'cyrillic' })}
            >
              {t('settings.transcriptionCyrillic')}
            </button>
          </div>
          <p className="hint">{t('settings.transcriptionHint')}</p>
        </section>

        <section className="panel settings-tab settings-tab--cards">
          <div className="panel-head">
            <div>
              <h2>{t('settings.speech')}</h2>
              <p>{t('settings.speechSub')}</p>
            </div>
          </div>

          <div className="field">
            <label htmlFor="settings-tts-voice">{t('settings.speechVoice')}</label>
            <Select
              id="settings-tts-voice"
              value={selectedVoice}
              onChange={(event) =>
                setSettings({ ttsVoiceURI: event.target.value || null })
              }
              disabled={!voices.length}
            >
              <option value="">{t('settings.speechVoiceAuto')}</option>
              {voices.map((voice) => (
                <option key={voiceId(voice)} value={voiceId(voice)}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </Select>
          </div>

          {voicesLoaded && voices.length === 0 && (
            <p className="hint">{t('settings.speechNoVoices')}</p>
          )}

          <div className="goal-row">
            <div className="goal-value">
              <strong>{rateLabel}×</strong>
              <span>{t('settings.speechRate')}</span>
            </div>
          </div>
          <input
            className="range"
            type="range"
            min={0.5}
            max={1.5}
            step={0.05}
            value={data.settings.ttsRate}
            onChange={(event) =>
              setSettings({ ttsRate: Number(event.target.value) })
            }
            aria-label={t('settings.speechRateAria')}
          />
          <div className="range-scale">
            <span>0.5×</span>
            <span>1.5×</span>
          </div>

          <div className="field tts-autoplay-field">
            <label htmlFor="settings-tts-autoplay">
              {t('settings.speechAutoplay')}
            </label>
            <Select
              id="settings-tts-autoplay"
              value={data.settings.ttsAutoplay}
              onChange={(event) =>
                setSettings({ ttsAutoplay: event.target.value as TtsAutoplay })
              }
            >
              <option value="off">{t('settings.speechAutoplayOff')}</option>
              <option value="reading">{t('settings.speechAutoplayReading')}</option>
              <option value="always">{t('settings.speechAutoplayAlways')}</option>
            </Select>
            <p className="field-hint">{t('settings.speechAutoplayHint')}</p>
          </div>

          <div className="settings-actions">
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => void speakJa('こんにちは')}
            >
              <Icon name="speaker" size={15} />
              {t('settings.speechTest')}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={onOpenTtsHelp}
            >
              <Icon name="help" size={15} />
              {t('settings.speechHelp')}
            </button>
          </div>
          <p className="hint">{t('settings.speechHint')}</p>
        </section>

        <section className="panel settings-tab settings-tab--app">
          <div className="panel-head">
            <div>
              <h2>{t('settings.trash')}</h2>
              <p>{t('settings.trashSub')}</p>
            </div>
          </div>

          <div className="field">
            <label htmlFor="settings-trash-retention">
              {t('settings.trashRetention')}
            </label>
            <Select
              id="settings-trash-retention"
              value={String(data.settings.trashRetentionDays)}
              onChange={(event) => {
                const days = Number(event.target.value)
                setSettings({ trashRetentionDays: days })
                // Сразу убираем записи, которые не проходят по новому сроку.
                updateData((current) => ({
                  ...current,
                  trash: pruneTrash(current.trash, Date.now(), days),
                }))
              }}
            >
              {Array.from({ length: MAX_TRASH_RETENTION_DAYS }, (_, index) => index + 1).map(
                (days) => (
                  <option key={days} value={days}>
                    {t('settings.trashDays', { n: days })}
                  </option>
                ),
              )}
              <option value={0}>{t('settings.trashNever')}</option>
            </Select>
          </div>

          <p className="hint">{t('settings.trashHint')}</p>
        </section>

        <section className="panel settings-tab settings-tab--app">
          <div className="panel-head">
            <div>
              <h2>{t('settings.shortcuts')}</h2>
              <p>{t('settings.shortcutsSub')}</p>
            </div>
          </div>
          <div className="shortcuts">
            <div>
              <kbd>{t('settings.keySpace')}</kbd>
              <span>{t('settings.shortcutFlip')}</span>
            </div>
            <div>
              <kbd>1</kbd>
              <span>{t('settings.shortcutAgain')}</span>
            </div>
            <div>
              <kbd>2</kbd>
              <span>{t('settings.shortcutHard')}</span>
            </div>
            <div>
              <kbd>3</kbd>
              <span>{t('settings.shortcutGood')}</span>
            </div>
            <div>
              <kbd>4</kbd>
              <span>{t('settings.shortcutEasy')}</span>
            </div>
            <div>
              <kbd>esc</kbd>
              <span>{t('settings.shortcutEscape')}</span>
            </div>
          </div>
        </section>

        <section className="panel settings-tab settings-tab--app">
          <div className="panel-head">
            <div>
              <h2>{t('settings.appearance')}</h2>
              <p>{t('settings.theme')}</p>
            </div>
          </div>
          <div className="segmented">
            {THEMES.map((theme) => (
              <button
                key={theme.value}
                className={data.settings.theme === theme.value ? 'active' : ''}
                onClick={() => setSettings({ theme: theme.value })}
              >
                <Icon name={theme.icon} size={16} />
                {t(theme.labelKey)}
              </button>
            ))}
          </div>
        </section>
      </div>

      <footer className="about">
        <span className="brand-mark small">言</span>
        <div>
          <strong>{t('brand.name')} · 言葉</strong>
          <span>{t('settings.about', { version: APP_VERSION })}</span>
        </div>
      </footer>
    </div>
  )
}
