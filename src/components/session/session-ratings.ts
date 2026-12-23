import type { Rating } from '../../types'

export const RATINGS: { rating: Rating; labelKey: string; key: string }[] = [
  { rating: 'again', labelKey: 'session.ratings.again', key: '1' },
  { rating: 'hard', labelKey: 'session.ratings.hard', key: '2' },
  { rating: 'good', labelKey: 'session.ratings.good', key: '3' },
  { rating: 'easy', labelKey: 'session.ratings.easy', key: '4' },
]

export const RATING_BY_KEY: Record<string, Rating> = Object.fromEntries(
  RATINGS.map((item) => [item.key, item.rating]),
)

export const RATING_LABEL_KEY: Record<Rating, string> = {
  again: 'session.ratings.again',
  hard: 'session.ratings.hard',
  good: 'session.ratings.good',
  easy: 'session.ratings.easy',
}
