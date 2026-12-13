// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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

const noop = () => {}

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
  it('фильтрует карточки по запросу из поиска', () => {
    render(<CardBrowser query="ねこ" onQueryChange={noop} />)

    expect(screen.getByLabelText('ねこ')).toBeTruthy()
    expect(screen.queryByLabelText('いぬ')).toBeNull()
  })

  it('меняет шаблон у выбранных карточек', () => {
    render(<CardBrowser query="" onQueryChange={noop} />)

    fireEvent.click(screen.getByLabelText('ねこ'))
    fireEvent.click(screen.getByLabelText('いぬ'))
    fireEvent.click(screen.getByLabelText('browser.templateSelect'))
    fireEvent.click(screen.getByRole('option', { name: 'kana' }))

    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: { template: string }[]
    }
    const next = update(store.data)
    expect(next.cards.map((card) => card.template)).toEqual(['kana', 'kana'])
  })

  it('сохраняет выделение после массового действия', () => {
    const { rerender } = render(<CardBrowser query="" onQueryChange={noop} />)

    fireEvent.click(screen.getByLabelText('ねこ'))
    fireEvent.click(screen.getByLabelText('いぬ'))
    fireEvent.change(screen.getByLabelText('browser.addTag'), {
      target: { value: 'test' },
    })
    fireEvent.click(screen.getByText('browser.add'))

    const update = store.update.mock.calls[0][0] as (current: unknown) => unknown
    store.data = update(store.data)
    rerender(<CardBrowser query="" onQueryChange={noop} />)

    expect((screen.getByLabelText('ねこ') as HTMLInputElement).checked).toBe(true)
    expect((screen.getByLabelText('いぬ') as HTMLInputElement).checked).toBe(true)
    expect(document.querySelector('.browser-bulk')).toBeTruthy()
  })

  it('убирает из выделения карточки, выпавшие из фильтра', async () => {
    const { rerender } = render(<CardBrowser query="" onQueryChange={noop} />)

    const statusNew = [...document.querySelectorAll('.status-filter-btn')].find(
      (button) => button.textContent.trim() === 'browser.statusNew',
    )
    fireEvent.click(statusNew as HTMLButtonElement)
    fireEvent.click(screen.getByLabelText('browser.selectAll'))
    fireEvent.click(screen.getByText('browser.markKnown'))

    const update = store.update.mock.calls[0][0] as (current: unknown) => unknown
    store.data = update(store.data)
    rerender(<CardBrowser query="" onQueryChange={noop} />)

    await waitFor(() => {
      expect(document.querySelector('.browser-bulk')).toBeNull()
    })
  })
})
