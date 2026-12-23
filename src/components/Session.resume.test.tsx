// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { Session } from './Session'
import { makeCard, makeData, makeDeck, makeSettings, makeSrs } from '../test/factories'
import type {
  AppData,
  Card,
  QueueItem,
  RatingUndo,
  SavedSession,
  SessionChunk,
} from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown as AppData,
    rateCard: vi.fn(),
    undoRating: vi.fn(),
    update: vi.fn(),
    setSettings: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('../lib/tts', () => ({
  speakJa: vi.fn(),
  ttsAutoplayEnabled: () => false,
}))

vi.mock('./FitText', () => ({
  FitText: ({ text, content }: { text: string; content?: ReactNode }) =>
    content ?? text,
}))

const wordCard = (id: string, front: string, meaning: string): Card =>
  makeCard({
    id,
    deckId: 'deck-1',
    template: 'word',
    front,
    reading: front,
    meaning,
  })

const cards = [
  wordCard('word-1', '食べる', 'есть'),
  wordCard('word-2', '飲む', 'пить'),
]
const items: QueueItem[] = [
  { cardId: 'word-1', isNew: false },
  { cardId: 'word-2', isNew: false },
]

function setup(options: {
  items?: QueueItem[]
  onSnapshot?: (snapshot: SavedSession | null) => void
  initialPos?: number
  initialStats?: SavedSession['stats']
  initialMistakes?: SavedSession['mistakes']
  chunk?: SessionChunk
  relatedKanji?: string
  browse?: boolean
}) {
  store.data = makeData({
    decks: [makeDeck({ id: 'deck-1', name: 'Слова' })],
    cards,
    settings: makeSettings(),
  })
  return render(
    <Session
      deckId="deck-1"
      items={options.items ?? items}
      mode="reading"
      browse={options.browse}
      onSnapshot={options.onSnapshot}
      initialPos={options.initialPos}
      initialStats={options.initialStats}
      initialMistakes={options.initialMistakes}
      chunk={options.chunk}
      relatedKanji={options.relatedKanji}
      onClose={() => {}}
    />,
  )
}

beforeEach(() => {
  store.rateCard.mockReset()
  store.rateCard.mockImplementation(
    (cardId: string): RatingUndo => ({
      cardId,
      srs: makeSrs(),
      suspended: false,
      autoPaused: false,
      historyKey: '2026-01-15',
      day: null,
    }),
  )
  store.undoRating.mockReset()
  store.update.mockReset()
  store.setSettings.mockReset()
})

afterEach(cleanup)

describe('Session: восстановление сессии', () => {
  it('стартует с сохранённой позиции, статистики и ошибок', () => {
    const onSnapshot = vi.fn()
    const stats: SavedSession['stats'] = {
      reviews: 1,
      correct: 1,
      newCards: 0,
      startedAt: 1000,
      inputAttempts: 0,
      inputCorrect: 0,
    }
    const mistakes = [{ cardId: 'word-1', count: 1 }]

    setup({
      onSnapshot,
      initialPos: 1,
      initialStats: stats,
      initialMistakes: mistakes,
    })

    expect(screen.getByText('2 / 2')).toBeTruthy()
    const snapshot = onSnapshot.mock.calls.at(-1)?.[0] as SavedSession
    expect(snapshot).toMatchObject({
      deckId: 'deck-1',
      items,
      pos: 1,
      mode: 'reading',
      stats,
      mistakes,
    })
  })

  it('сохраняет снимок после перехода к следующей карточке и очищает в конце', () => {
    const onSnapshot = vi.fn()
    setup({ onSnapshot })
    onSnapshot.mockClear()

    fireEvent.click(screen.getByRole('button', { name: /session\.showAnswer/ }))
    fireEvent.click(screen.getByText('session.ratings.good'))

    expect(screen.getByText('2 / 2')).toBeTruthy()
    expect(onSnapshot).toHaveBeenCalledWith(
      expect.objectContaining({
        pos: 1,
        stats: expect.objectContaining({ reviews: 1, correct: 1 }),
      }),
    )

    onSnapshot.mockClear()
    fireEvent.click(screen.getByRole('button', { name: /session\.showAnswer/ }))
    fireEvent.click(screen.getByText('session.ratings.good'))

    expect(onSnapshot).toHaveBeenLastCalledWith(null)
  })

  it('передаёт план следующей порции своей подборки', () => {
    const onSnapshot = vi.fn()
    const chunk: SessionChunk = {
      pool: [...items, { cardId: 'word-1', isNew: false }],
      size: 1,
      offset: 1,
    }
    setup({ onSnapshot, chunk })

    const snapshot = onSnapshot.mock.calls.at(-1)?.[0] as SavedSession
    expect(snapshot.chunk).toEqual(chunk)
  })

  it('сохраняет метку сессии слов с кандзи', () => {
    const onSnapshot = vi.fn()
    setup({ onSnapshot, relatedKanji: '水' })
    const snapshot = onSnapshot.mock.calls.at(-1)?.[0] as SavedSession
    expect(snapshot.relatedKanji).toBe('水')
  })

  it('не сохраняет свободный просмотр', () => {
    const onSnapshot = vi.fn()
    setup({ onSnapshot, browse: true })
    expect(onSnapshot).not.toHaveBeenCalled()
  })
})
