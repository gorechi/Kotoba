// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CardBrowser } from './CardBrowser'
import { makeCard, makeData, makeDeck } from '../test/factories'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown,
    update: vi.fn(),
    trackWork: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key, locale: { intl: 'en-US' } }),
}))

afterEach(() => {
  cleanup()
  store.update.mockClear()
})

beforeEach(() => {
  const deck = makeDeck({ id: 'deck-1', defaultTemplate: 'word' })
  store.data = makeData({
    decks: [deck],
    cards: [
      makeCard({ id: 'card-1', deckId: 'deck-1', front: 'ねこ', template: 'word' }),
      makeCard({ id: 'card-2', deckId: 'deck-1', front: 'いぬ', template: 'word' }),
    ],
  })
})

describe('CardBrowser', () => {
  it('меняет шаблон у выбранных карточек', () => {
    render(<CardBrowser />)

    fireEvent.click(screen.getByLabelText('ねこ'))
    fireEvent.click(screen.getByLabelText('いぬ'))
    fireEvent.click(screen.getByText('browser.chooseTemplate'))

    fireEvent.click(screen.getByLabelText('browser.template'))
    fireEvent.click(screen.getByRole('option', { name: 'kana' }))
    fireEvent.click(screen.getByText('browser.templateApply'))

    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: { template: string }[]
    }
    const next = update(store.data)
    expect(next.cards.map((card) => card.template)).toEqual(['kana', 'kana'])
  })
})
