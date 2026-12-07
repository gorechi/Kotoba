import type {
  Rating,
  SrsEasyBonus,
  SrsGrowth,
  SrsHardGrowth,
  SrsPreset,
  SrsSettings,
  SrsState,
} from '../types'
import { translate } from './i18n'

export const DAY = 86_400_000

/** Человеческие категории роста превращаются в множители только здесь. */
export const SRS_GROWTH_FACTORS: Record<SrsGrowth, number> = {
  slow: 0.9,
  normal: 1,
  fast: 1.1,
}

export const SRS_HARD_FACTORS: Record<SrsHardGrowth, number> = {
  low: 1.1,
  normal: 1.2,
  high: 1.3,
}

export const SRS_EASY_BONUSES: Record<SrsEasyBonus, number> = {
  low: 1.2,
  normal: 1.4,
  high: 1.6,
}

/** Текущее поведение SRS до появления гибких настроек. */
export const STANDARD_SRS_SETTINGS: SrsSettings = {
  preset: 'standard',
  againMinutes: 10,
  hardHours: 12,
  goodHours: 24,
  easyDays: 3,
  maxIntervalDays: 365,
  growth: 'normal',
  hardGrowth: 'normal',
  easyBonus: 'normal',
}

export const SRS_PRESETS: Record<Exclude<SrsPreset, 'custom'>, SrsSettings> = {
  soft: {
    preset: 'soft',
    againMinutes: 20,
    hardHours: 24,
    goodHours: 48,
    easyDays: 5,
    maxIntervalDays: 730,
    growth: 'fast',
    hardGrowth: 'high',
    easyBonus: 'high',
  },
  standard: STANDARD_SRS_SETTINGS,
  intensive: {
    preset: 'intensive',
    againMinutes: 5,
    hardHours: 6,
    goodHours: 12,
    easyDays: 1,
    maxIntervalDays: 180,
    growth: 'slow',
    hardGrowth: 'low',
    easyBonus: 'low',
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

function pickEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.includes(value as T) ? (value as T) : fallback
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
    growth: pickEnum(value.growth, ['slow', 'normal', 'fast'], 'normal'),
    hardGrowth: pickEnum(value.hardGrowth, ['low', 'normal', 'high'], 'normal'),
    easyBonus: pickEnum(value.easyBonus, ['low', 'normal', 'high'], 'normal'),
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
  const growth = SRS_GROWTH_FACTORS[settings.growth]
  const hardFactor = SRS_HARD_FACTORS[settings.hardGrowth]
  const easyBonus = SRS_EASY_BONUSES[settings.easyBonus]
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
          : Math.min(max, prev.interval * hardFactor * growth)
      next.ease = Math.max(1.3, prev.ease - 0.15)
      break
    case 'good':
      next.interval =
        prev.interval < 1
          ? Math.min(max, settings.goodHours / 24)
          : Math.min(max, prev.interval * prev.ease * growth)
      break
    case 'easy':
      next.interval =
        prev.interval < 1
          ? Math.min(max, settings.easyDays)
          : Math.min(max, prev.interval * prev.ease * easyBonus * growth)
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
