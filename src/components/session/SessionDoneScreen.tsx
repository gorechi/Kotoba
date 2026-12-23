import type { Card, Rating, StudyScript } from '../../types'
import { useI18n } from '../../lib/i18n-react'
import { cardMeaning } from '../../lib/content'
import { cardSurfaces } from '../../lib/card-display'
import { formatDuration } from '../../lib/utils'
import { speakJa } from '../../lib/tts'
import { Icon } from '../Icon'
import { RATING_LABEL_KEY } from './session-ratings'

export interface SessionStats {
  reviews: number
  correct: number
  newCards: number
  startedAt: number
  inputAttempts: number
  inputCorrect: number
}

export interface MistakeRow {
  card: Card
  count: number
  isKanji: boolean
}

interface SessionDoneScreenProps {
  stats: SessionStats
  doneAccuracy: number
  hasInputStats: boolean
  mistakeRows: MistakeRow[]
  studyScript: StudyScript
  lastRating: Rating | null
  canRestart: boolean
  onUndo: () => void
  onClose: () => void
  onPracticeMistakes: () => void
  onRestart: () => void
}

/** Экран итогов сессии с разбором ошибок. */
export function SessionDoneScreen({
  stats,
  doneAccuracy,
  hasInputStats,
  mistakeRows,
  studyScript,
  lastRating,
  canRestart,
  onUndo,
  onClose,
  onPracticeMistakes,
  onRestart,
}: SessionDoneScreenProps) {
  const { t } = useI18n()

  return (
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
          <button className="btn btn-ghost btn-lg" onClick={onUndo}>
            <Icon name="rotate" size={16} />
            {t('session.undo', { rating: t(RATING_LABEL_KEY[lastRating]) })}
          </button>
        )}
        <button
          className={`btn btn-lg ${mistakeRows.length > 0 ? 'btn-ghost' : 'btn-primary'}`}
          onClick={onClose}
        >
          {t('session.doneButton')}
        </button>
        {mistakeRows.length > 0 && (
          <button className="btn btn-primary btn-lg" onClick={onPracticeMistakes}>
            <Icon name="rotate" size={16} />
            {t('session.practiceMistakes')}
          </button>
        )}
        {canRestart && (
          <button className="btn btn-ghost btn-lg" onClick={onRestart}>
            {t('session.another')}
          </button>
        )}
      </div>
    </div>
  )
}
