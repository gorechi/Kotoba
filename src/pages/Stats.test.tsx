// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { Stats } from './Stats'
import { makeCard, makeData, makeDayStat, makeDeck, makeSrs } from '../test/factories'
import { dayKey } from '../lib/utils'
import type { AppData } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown as AppData,
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (key === 'cardTemplate.word.name') return 'Word'
      if (key === 'cardTemplate.kana.name') return 'Kana symbols'
      return params ? `${key}(${Object.values(params).join(',')})` : key
    },
    locale: { intl: 'en-US' },
  }),
}))

beforeEach(() => {
  const now = Date.now()
  const today = dayKey(now)
  store.data = makeData({
    decks: [makeDeck({ id: 'deck-1', name: 'Words' })],
    cards: [
      makeCard({
        id: 'learned',
        deckId: 'deck-1',
        template: 'word',
        srs: makeSrs({ introduced: true }),
      }),
      makeCard({ id: 'fresh', deckId: 'deck-1', template: 'kana' }),
    ],
    history: {
      [today]: makeDayStat({
        reviews: 10,
        correct: 8,
        newCards: 2,
        ms: 60_000,
        reviewByDeck: { 'deck-1': 10 },
        newByDeck: { 'deck-1': 2 },
      }),
    },
  })
})

afterEach(cleanup)

describe('Stats: расширенные показатели', () => {
  it('показывает темп за 30 дней, типы карточек, активность колод и среднее время', () => {
    render(<Stats />)

    expect(screen.getByText('stats.paceTitle')).toBeTruthy()
    expect(screen.getByText('stats.paceReviews')).toBeTruthy()
    expect(screen.getByText('stats.paceNew')).toBeTruthy()
    expect(screen.getByText('stats.byTypeTitle')).toBeTruthy()
    expect(screen.getByText('Word')).toBeTruthy()
    expect(screen.getByText('Kana symbols')).toBeTruthy()
    expect(screen.getAllByText('stats.deckReviews30(10)').length).toBeGreaterThan(0)
    expect(screen.getAllByText('stats.deckNew30(2)').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/stats\.deckLastStudied/).length).toBeGreaterThan(0)
    expect(screen.getByText('stats.avgReviewTime')).toBeTruthy()
  })
})
