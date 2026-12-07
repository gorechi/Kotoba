import type { Rating, SrsPreset, SrsSettings, SrsState } from '../types'
import { translate } from './i18n'

export const DAY = 86_400_000

/** Текущее поведение SRS до появления гибких настроек. */
export const STANDARD_SRS_SETTINGS: SrsSettings = {
  preset: 'standard',
  againMinutes: 10,
  hardHours: 12,
  goodHours: 24,
  easyDays: 3,
  maxIntervalDays: 365,
  hardFactor: 1.2,
  easyBonus: 1.4,
  growthFactor: 1,
}

export const SRS_PRESETS: Record<Exclude<SrsPreset, 'custom'>, SrsSettings> = {
  soft: {
    preset: 'soft',
    againMinutes: 20,
    hardHours: 24,
    goodHours: 48,
    easyDays: 5,
    maxIntervalDays: 730,
    hardFactor: 1.25,
    easyBonus: 1.5,
    growthFactor: 1.1,
  },
  standard: STANDARD_SRS_SETTINGS,
  intensive: {
    preset: 'intensive',
    againMinutes: 5,
    hardHours: 6,
    goodHours: 12,
    easyDays: 1,
    maxIntervalDays: 180,
    hardFactor: 1.15,
    easyBonus: 1.3,
    growthFactor: 0.9,
  },
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  return Math.round(clampNumber(value, min, max, fallback))
}

/**
 * Приводит настройки SRS к безопасным значениям.
 * Готовый пресет всегда важнее сохранённых чисел: так пресеты остаются целостными.
 */
export function resolveSrsSettings(raw: unknown): SrsSettings {
  if (!isObject(raw)) return { ...STANDARD_SRS_SETTINGS }
  const value = raw as Partial<SrsSettings>
  if (value.preset === 'soft' || value.preset === 'standard' || value.preset === 'intensive') {
    return { ...SRS_PRESETS[value.preset] }
  }
  if (value.preset === undefined) return { ...STANDARD_SRS_SETTINGS }
  return {
    preset: 'custom',
    againMinutes: clampInt(
      value.againMinutes,
      1,
      120,
      STANDARD_SRS_SETTINGS.againMinutes,
    ),
    hardHours: clampInt(value.hardHours, 1, 72, STANDARD_SRS_SETTINGS.hardHours),
    goodHours: clampInt(value.goodHours, 1, 168, STANDARD_SRS_SETTINGS.goodHours),
    easyDays: clampInt(value.easyDays, 1, 30, STANDARD_SRS_SETTINGS.easyDays),
    maxIntervalDays: clampInt(
      value.maxIntervalDays,
      30,
      3650,
      STANDARD_SRS_SETTINGS.maxIntervalDays,
    ),
    hardFactor: clampNumber(
      value.hardFactor,
      1,
      2,
      STANDARD_SRS_SETTINGS.hardFactor,
    ),
    easyBonus: clampNumber(
      value.easyBonus,
      1,
      3,
      STANDARD_SRS_SETTINGS.easyBonus,
    ),
    growthFactor: clampNumber(
      value.growthFactor,
      0.5,
      2,
      STANDARD_SRS_SETTINGS.growthFactor,
    ),
  }
}

export function freshSrs(): SrsState {
  return {
    due: 0,
    interval: 0,
    ease: 2.3,
    reps: 0,
    lapses: 0,
    introduced: false,
    lastReviewed: null,
  }
}

/** Состояние «выучено вручную»: карточка уходит из активного изучения. */
export function knownSrs(now = Date.now()): SrsState {
  return {
    due: now + 365 * DAY,
    interval: 365,
    ease: 2.8,
    reps: 1,
    lapses: 0,
    introduced: true,
    lastReviewed: now,
  }
}

export function applyRating(
  prev: SrsState,
  rating: Rating,
  now: number,
  settings: SrsSettings = STANDARD_SRS_SETTINGS,
): SrsState {
  const max = settings.maxIntervalDays
  const next: SrsState = {
    ...prev,
    reps: prev.reps + 1,
    introduced: true,
    lastReviewed: now,
    lastRating: rating,
  }

  switch (rating) {
    case 'again':
      next.interval = Math.min(max, settings.againMinutes / 1440)
      next.ease = Math.max(1.3, prev.ease - 0.2)
      next.lapses = prev.lapses + 1
      break
    case 'hard':
      next.interval =
        prev.interval < 1
          ? Math.min(max, settings.hardHours / 24)
          : Math.min(max, prev.interval * settings.hardFactor * settings.growthFactor)
      next.ease = Math.max(1.3, prev.ease - 0.15)
      break
    case 'good':
      next.interval =
        prev.interval < 1
          ? Math.min(max, settings.goodHours / 24)
          : Math.min(max, prev.interval * prev.ease * settings.growthFactor)
      break
    case 'easy':
      next.interval =
        prev.interval < 1
          ? Math.min(max, settings.easyDays)
          : Math.min(
              max,
              prev.interval * prev.ease * settings.easyBonus * settings.growthFactor,
            )
      next.ease = Math.min(2.8, prev.ease + 0.15)
      break
  }

  next.due = now + Math.round(next.interval * DAY)
  return next
}

export function formatInterval(days: number): string {
  if (!Number.isFinite(days) || days <= 0) return translate('interval.now')
  if (days < 1 / 24) {
    const n = Math.max(1, Math.round(days * 1440))
    return translate('interval.minutes', { n })
  }
  if (days < 1) {
    const n = Math.max(1, Math.round(days * 24))
    return translate('interval.hours', { n })
  }
  if (days < 30) {
    const n = Math.round(days)
    return translate('interval.days', { n })
  }
  if (days < 365) {
    const n = Math.round(days / 30)
    return translate('interval.months', { n })
  }
  const n = Math.round(days / 365)
  return translate('interval.years', { n })
}

export function intervalPreview(
  srs: SrsState,
  rating: Rating,
  settings: SrsSettings = STANDARD_SRS_SETTINGS,
): string {
  const next = applyRating(srs, rating, Date.now(), settings)
  return formatInterval(next.interval)
}
