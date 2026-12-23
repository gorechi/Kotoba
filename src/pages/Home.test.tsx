// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Home } from './Home'
import { makeCard, makeData, makeDeck, makeSettings } from '../test/factories'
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
  render(
    <Home
      onNavigate={onNavigate}
      onStudy={noop}
      onCustomStudy={() => true}
      onBrowseCustom={() => true}
    />,
  )
  return { onNavigate }
}

describe('Home: кнопка «Продолжить»', () => {
  it('открывает последнюю изученную колоду', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Слова' })
    const { onNavigate } = renderHome(
      makeData({
        decks: [deck],
        cards: [makeCard({ id: 'card-1', deckId: 'deck-1' })],
        settings: makeSettings({ lastDeckId: 'deck-1' }),
      }),
    )

    const button = screen.getByText('home.cta.continueDeck(Слова)')
    fireEvent.click(button)
    expect(onNavigate).toHaveBeenCalledWith({
      name: 'deck',
      deckId: 'deck-1',
    })
  })

  it('не показывает кнопку для удалённой или пустой колоды', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Слова' })
    renderHome(
      makeData({
        decks: [deck],
        cards: [],
        settings: makeSettings({ lastDeckId: 'deck-1' }),
      }),
    )
    expect(screen.queryByText(/home\.cta\.continueDeck/)).toBeNull()
    cleanup()

    renderHome(
      makeData({
        decks: [],
        cards: [makeCard({ id: 'card-1', deckId: 'deck-1' })],
        settings: makeSettings({ lastDeckId: 'deck-1' }),
      }),
    )
    expect(screen.queryByText(/home\.cta\.continueDeck/)).toBeNull()
  })
})
