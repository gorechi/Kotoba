// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Home } from './Home'
import {
  makeCard,
  makeData,
  makeDeck,
  makeSavedSession,
} from '../test/factories'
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
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}(${Object.values(params).join(',')})` : key,
  }),
}))

vi.mock('../components/CustomStudy', () => ({
  CustomStudy: () => null,
}))

const noop = () => {}

afterEach(cleanup)

function renderHome(data: AppData) {
  store.data = data
  const onNavigate = vi.fn()
  const onContinueSession = vi.fn()
  render(
    <Home
      onNavigate={onNavigate}
      onStudy={noop}
      onCustomStudy={() => true}
      onBrowseCustom={() => true}
      onContinueSession={onContinueSession}
    />,
  )
  return { onNavigate, onContinueSession }
}

describe('Home: кнопка «Продолжить»', () => {
  it('показывается только при сохранённой незавершённой сессии и продолжает её', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Слова' })
    const { onNavigate, onContinueSession } = renderHome(
      makeData({
        decks: [deck],
        cards: [makeCard({ id: 'card-1', deckId: 'deck-1' })],
        activeSession: makeSavedSession({
          deckId: 'deck-1',
          items: [{ cardId: 'card-1', isNew: false }],
        }),
      }),
    )

    const button = screen.getByText('home.cta.continueDeck(Слова)')
    fireEvent.click(button)
    expect(onContinueSession).toHaveBeenCalledTimes(1)
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('не показывает кнопку без активной сессии и после обычного завершения', () => {
    renderHome(
      makeData({
        decks: [makeDeck({ id: 'deck-1', name: 'Слова' })],
        cards: [makeCard({ id: 'card-1', deckId: 'deck-1' })],
      }),
    )
    expect(screen.queryByText(/home\.cta\.continueDeck/)).toBeNull()
  })

  it('не показывает кнопку для удалённой, пустой или некорректной сессии', () => {
    renderHome(
      makeData({
        decks: [makeDeck({ id: 'deck-1', name: 'Слова' })],
        cards: [],
        activeSession: makeSavedSession(),
      }),
    )
    expect(screen.queryByText(/home\.cta\.continueDeck/)).toBeNull()
    cleanup()

    renderHome(
      makeData({
        decks: [],
        cards: [makeCard({ id: 'card-1', deckId: 'deck-1' })],
        activeSession: makeSavedSession(),
      }),
    )
    expect(screen.queryByText(/home\.cta\.continueDeck/)).toBeNull()
    cleanup()

    renderHome(
      makeData({
        decks: [makeDeck({ id: 'deck-1', name: 'Слова' })],
        cards: [makeCard({ id: 'card-1', deckId: 'deck-1' })],
        activeSession: makeSavedSession({ pos: 1 }),
      }),
    )
    expect(screen.queryByText(/home\.cta\.continueDeck/)).toBeNull()
  })

  it('показывает название своей подборки из сохранённой сессии', () => {
    renderHome(
      makeData({
        decks: [makeDeck({ id: 'deck-1', name: 'Слова' })],
        cards: [makeCard({ id: 'card-1', deckId: 'deck-1' })],
        activeSession: makeSavedSession({
          title: 'Ошибки',
          custom: {
            deckId: 'all',
            status: 'mistakes',
            kind: 'all',
            limit: 0,
          },
        }),
      }),
    )
    expect(screen.getByText('home.cta.continueDeck(Ошибки)')).toBeTruthy()
  })
})
