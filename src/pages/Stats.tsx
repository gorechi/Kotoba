import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { cardTemplateName } from '../lib/card-templates'
import { deckTitle } from '../lib/content'
import { Icon } from '../components/Icon'
import {
  accuracy,
  averageReviewTime,
  buildHeatmap,
  dailyGoalProgress,
  dayModeStat,
  deckActivity,
  deckStat,
  HEATMAP_WEEKS,
  lastDays,
  memoryStrength,
  modeAccuracy,
  nearestMilestone,
  overallStat,
  paceForecast,
  paceStats,
  personalRecords,
  streak,
  templateBreakdown,
  todayStat,
  totalModeStudyTime,
  totalReviews,
  totalStudyTime,
  upcomingLoad,
  type HeatmapDay,
} from '../lib/stats'
import { formatDuration, formatShortDate } from '../lib/utils'
import {
  DailyGoalCard,
  MemoryStrengthCard,
  MilestoneCard,
  PaceCard,
  PlanPanel,
  RecordsCard,
  WeeklyRecapCard,
} from '../components/StatsBlocks'

export function Stats() {
  const { data } = useStore()
  const { t, locale } = useI18n()
  const now = Date.now()
  const dayStart = data.settings.dayStartHour
  const heatmap = buildHeatmap(data.history, now, locale.intl, dayStart)
  const overall = overallStat(data.cards, now)
  const today = todayStat(data, now)
  const days = streak(data.history, now, dayStart)
  const weekAccuracy = accuracy(data.history, 7, now, dayStart)
  const points = lastDays(data.history, 14, now, dayStart)
  const max = Math.max(5, ...points.map((point) => point.reviews))
  const reviewsTotal = totalReviews(data.history)
  const timeTotal = totalStudyTime(data.history)
  const last14 = points.reduce((sum, point) => sum + point.reviews, 0)
  const todayKey = points[points.length - 1]?.key
  const writingToday = dayModeStat(todayKey ? data.history[todayKey] : undefined, 'writing')
  const writing14 = points.reduce((sum, point) => sum + point.writingReviews, 0)
  const writingAccuracy = modeAccuracy(data.history, 'writing', 7, now, dayStart)
  const writingTimeTotal = totalModeStudyTime(data.history, 'writing')
  const inputToday = dayModeStat(todayKey ? data.history[todayKey] : undefined, 'input')
  const input14 = points.reduce((sum, point) => sum + point.inputReviews, 0)
  const inputAccuracy = modeAccuracy(data.history, 'input', 7, now, dayStart)
  const inputTimeTotal = totalModeStudyTime(data.history, 'input')
  const dailyGoal = dailyGoalProgress(today, data.settings)
  const milestone = nearestMilestone(reviewsTotal, overall.learned, days, data.settings)
  const strength = memoryStrength(data.cards)
  const records = personalRecords(data.history)
  const pace = paceStats(data.history, 30, now, dayStart)
  const avgReviewTime = averageReviewTime(data.history)
  const templates = templateBreakdown(data.cards)

  /** Подсказка клетки календаря: повторения и действия с карточками. */
  const heatmapLabel = (day: HeatmapDay) => {
    if (day.future) return undefined
    const parts: string[] = []
    if (day.reviews > 0) parts.push(t('stats.heatmapReviews', { n: day.reviews }))
    if (day.work > 0) parts.push(t('stats.heatmapWork', { n: day.work }))
    return parts.length
      ? t('stats.heatmapDayParts', { date: day.label, parts: parts.join(' · ') })
      : t('stats.heatmapDayEmpty', { date: day.label })
  }
  const forecast = paceForecast(
    data.cards,
    data.history,
    data.settings.newPerDay,
    now,
    14,
    dayStart,
  )
  const upcoming = upcomingLoad(data.cards, now, locale.intl, 7, dayStart)
  const weekPoints = points.slice(-7)
  const decks = [...data.decks].sort(
    (a, b) => Number(b.builtin) - Number(a.builtin) || a.createdAt - b.createdAt,
  )

  const percent = (value: number | null) => (value === null ? '—' : `${value}%`)

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">{t('stats.eyebrow')}</div>
          <h1>{t('stats.title')}</h1>
          <p className="page-sub">{t('stats.subtitle')}</p>
        </div>
      </header>

      <div className="stat-grid">
        <div className="stat-tile">
          <span className={`stat-tile-icon${days > 0 ? ' flame-lit' : ''}`}>
            <Icon name="flame" size={22} />
          </span>
          <strong>{days}</strong>
          <span>{t('stats.streak', { n: days })}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile-icon">
            <Icon name="check" size={22} />
          </span>
          <strong>{today.reviews}</strong>
          <span>{t('stats.reviewsToday', { n: today.reviews })}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile-icon">
            <Icon name="target" size={22} />
          </span>
          <strong>{percent(weekAccuracy)}</strong>
          <span>{t('stats.accuracy7')}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile-icon">
            <Icon name="layers" size={22} />
          </span>
          <strong>{overall.learned}</strong>
          <span>{t('stats.learnedOf', { total: overall.total })}</span>
        </div>
      </div>

      <div className="motivation-grid">
        <DailyGoalCard progress={dailyGoal} week={weekPoints} />
        <MilestoneCard milestone={milestone} />
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{t('stats.heatmapTitle')}</h2>
            <p>{t('stats.heatmapSub')}</p>
          </div>
          <span className="chart-total">
            {t('stats.heatmapTotal', { n: heatmap.total })}
            {heatmap.work > 0 && (
              <> · {t('stats.heatmapWork', { n: heatmap.work })}</>
            )}
          </span>
        </div>

        <div className="heatmap-scroll">
          <div
            className="heatmap"
            style={{
              gridTemplateColumns: `auto repeat(${HEATMAP_WEEKS}, var(--heatmap-cell))`,
            }}
          >
            <div className="heatmap-corner" aria-hidden="true" />
            {heatmap.months.map((month) => (
              <span
                key={`${month.week}-${month.label}`}
                className="heatmap-month"
                style={{
                  gridColumn: `${month.week + 2} / span ${month.span}`,
                  gridRow: 1,
                }}
                aria-hidden="true"
              >
                {month.label}
              </span>
            ))}
            {heatmap.weekdays.map((weekday) => (
              <span
                key={weekday.row}
                className="heatmap-weekday"
                style={{ gridColumn: 1, gridRow: weekday.row + 2 }}
                aria-hidden="true"
              >
                {weekday.label}
              </span>
            ))}
            {heatmap.weeks.map((days, weekIndex) =>
              days.map((day, dayIndex) => {
                const label = heatmapLabel(day)
                return (
                  <span
                    key={day.key}
                    className={`heatmap-cell heatmap-level-${day.level}${
                      day.future ? ' is-future' : ''
                    }`}
                    style={{ gridColumn: weekIndex + 2, gridRow: dayIndex + 2 }}
                    title={label}
                    aria-label={label}
                    role={label ? 'img' : undefined}
                    aria-hidden={day.future || undefined}
                  />
                )
              }),
            )}
          </div>
        </div>

        <div className="heatmap-footer">
          <span>{t('stats.heatmapActive', { n: heatmap.activeDays })}</span>
          <div className="heatmap-legend">
            <span>{t('stats.heatmapLess')}</span>
            {[0, 1, 2, 3, 4].map((level) => (
              <span
                key={level}
                className={`heatmap-legend-cell heatmap-level-${level}`}
                aria-hidden="true"
              />
            ))}
            <span>{t('stats.heatmapMore')}</span>
          </div>
        </div>

        {heatmap.total === 0 && heatmap.work === 0 && (
          <p className="empty-note chart-empty">{t('stats.heatmapEmpty')}</p>
        )}
      </section>

      <div className="stats-columns stats-columns--spaced">
        <MemoryStrengthCard strength={strength} />
        <RecordsCard records={records} />
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{t('stats.activity')}</h2>
            <p>{t('stats.activitySub')}</p>
          </div>
          <span className="chart-total">
            {t('stats.weekTotal', { n: last14 })}
            {writing14 > 0 ? t('stats.writingInline', { n: writing14 }) : ''}
            {input14 > 0 ? t('stats.inputInline', { n: input14 }) : ''}
          </span>
        </div>

        <div className="chart-legend">
          <span>
            <i className="legend-dot reading" />
            {t('stats.reading')}
          </span>
          <span>
            <i className="legend-dot writing" />
            {t('stats.writing')}
          </span>
          <span>
            <i className="legend-dot input" />
            {t('stats.input')}
          </span>
        </div>

        <div className="chart">
          {points.map((point) => {
            const height = Math.max(3, Math.round((point.reviews / max) * 100))
            const writingShare = point.reviews
              ? (point.writingReviews / point.reviews) * 100
              : 0
            const inputShare = point.reviews
              ? (point.inputReviews / point.reviews) * 100
              : 0
            const readingShare = Math.max(0, 100 - writingShare - inputShare)
            return (
              <div
                className={`chart-col${point.key === todayKey ? ' today' : ''}`}
                key={point.key}
                title={t('stats.chartTitle', {
                  key: point.key,
                  reviews: point.reviews,
                  reading: point.readingReviews,
                  writing: point.writingReviews,
                  input: point.inputReviews,
                })}
              >
                <div className="chart-bar-track">
                  <div
                    className={`chart-bar${point.reviews === 0 ? ' empty' : ''}`}
                    style={{ height: `${height}%` }}
                  >
                    {point.reviews > 0 && (
                      <span className="chart-bar-fill">
                        {point.writingReviews > 0 && (
                          <span
                            className="chart-bar-segment chart-bar-writing"
                            style={{ height: `${writingShare}%` }}
                          />
                        )}
                        {point.inputReviews > 0 && (
                          <span
                            className="chart-bar-segment chart-bar-input"
                            style={{ height: `${inputShare}%` }}
                          />
                        )}
                        {point.readingReviews > 0 && (
                          <span
                            className="chart-bar-segment chart-bar-reading"
                            style={{ height: `${readingShare}%` }}
                          />
                        )}
                      </span>
                    )}
                    {point.reviews > 0 && <span className="chart-value">{point.reviews}</span>}
                  </div>
                </div>
                <span className="chart-label">{point.day}</span>
              </div>
            )
          })}
        </div>

        {reviewsTotal === 0 && <p className="empty-note chart-empty">{t('stats.chartEmpty')}</p>}
      </section>

      <WeeklyRecapCard points={points} />

      {pace.reviews > 0 && <PaceCard pace={pace} />}

      <PlanPanel forecast={forecast} upcoming={upcoming} />

      <section className="panel writing-panel">
        <div className="panel-head">
          <div>
            <h2>{t('stats.writingPanel')}</h2>
            <p>{t('stats.writingPanelSub')}</p>
          </div>
          <span className="chart-total">{t('stats.today', { n: writingToday.reviews })}</span>
        </div>

        <div className="mode-stats">
          <div>
            <strong>{writingToday.reviews}</strong>
            <span>{t('stats.reviewsTodayLabel')}</span>
          </div>
          <div>
            <strong>{writing14}</strong>
            <span>{t('stats.twoWeeks')}</span>
          </div>
          <div>
            <strong>{percent(writingAccuracy)}</strong>
            <span>{t('stats.accuracy7short')}</span>
          </div>
          <div>
            <strong>{formatDuration(writingTimeTotal)}</strong>
            <span>{t('stats.writingTime')}</span>
          </div>
        </div>
      </section>

      <section className="panel input-panel">
        <div className="panel-head">
          <div>
            <h2>{t('stats.inputPanel')}</h2>
            <p>{t('stats.inputPanelSub')}</p>
          </div>
          <span className="chart-total">{t('stats.today', { n: inputToday.reviews })}</span>
        </div>

        <div className="mode-stats">
          <div>
            <strong>{inputToday.reviews}</strong>
            <span>{t('stats.reviewsTodayLabel')}</span>
          </div>
          <div>
            <strong>{input14}</strong>
            <span>{t('stats.twoWeeks')}</span>
          </div>
          <div>
            <strong>{percent(inputAccuracy)}</strong>
            <span>{t('stats.accuracy7short')}</span>
          </div>
          <div>
            <strong>{formatDuration(inputTimeTotal)}</strong>
            <span>{t('stats.inputTime')}</span>
          </div>
        </div>
      </section>

      <section className="panel template-panel">
        <div className="panel-head">
          <div>
            <h2>{t('stats.byTypeTitle')}</h2>
            <p>{t('stats.byTypeSub')}</p>
          </div>
        </div>

        {templates.length > 0 ? (
          <div className="template-rows">
            {templates.map((item) => (
              <div className="deck-row" key={item.template}>
                <div className="deck-row-main">
                  <div className="deck-row-top">
                    <strong>{cardTemplateName(t, item.template)}</strong>
                    <span>
                      {item.learned} / {item.total}
                    </span>
                  </div>
                  <div className="mini-bar">
                    <span
                      style={{ width: `${item.percent}%`, background: 'var(--heat-3)' }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-note">{t('stats.byTypeEmpty')}</p>
        )}
      </section>

      <div className="stats-columns">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{t('stats.byDeck')}</h2>
              <p>{t('stats.byDeckSub')}</p>
            </div>
          </div>

          <div className="deck-rows">
            {decks.map((deck) => {
              const stat = deckStat(data.cards, deck.id, now)
              const activity = deckActivity(data.history, deck.id, now, 30, dayStart)
              const lastStudied = activity.lastStudiedKey
                ? t('stats.deckLastStudied', {
                    date: formatShortDate(activity.lastStudiedKey, locale.intl),
                  })
                : t('stats.deckNotStudied')
              return (
                <div className="deck-row" key={deck.id}>
                  <span className="deck-dot" style={{ background: deck.accent }} />
                  <div className="deck-row-main">
                    <div className="deck-row-top">
                      <strong>{deckTitle(deck, t)}</strong>
                      <span>
                        {stat.learned} / {stat.total}
                      </span>
                    </div>
                    <div className="mini-bar">
                      <span style={{ width: `${stat.percent}%`, background: deck.accent }} />
                    </div>
                    <div className="deck-row-meta">
                      <span>{t('stats.deckReviews30', { n: activity.reviews })}</span>
                      <span>{t('stats.deckNew30', { n: activity.newCards })}</span>
                      <span>{lastStudied}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{t('stats.total')}</h2>
              <p>{t('stats.allTime')}</p>
            </div>
          </div>

          <dl className="facts">
            <div>
              <dt>{t('stats.reviews')}</dt>
              <dd>{reviewsTotal}</dd>
            </div>
            <div>
              <dt>{t('stats.studyTime')}</dt>
              <dd>{formatDuration(timeTotal)}</dd>
            </div>
            <div>
              <dt>{t('stats.cardsLearned')}</dt>
              <dd>
                {overall.learned} / {overall.total}
              </dd>
            </div>
            <div>
              <dt>{t('stats.avgReviewTime')}</dt>
              <dd>{avgReviewTime === null ? '—' : formatDuration(avgReviewTime)}</dd>
            </div>
            <div>
              <dt>{t('stats.newPerDay')}</dt>
              <dd>{data.settings.newPerDay}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  )
}
