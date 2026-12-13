// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DeckSettingsForm } from './DeckSettingsForm'
import { makeData, makeDeck } from '../test/factories'
import type { AppData } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown as AppData,
    update: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

afterEach(cleanup)

describe('DeckSettingsForm: системная кана', () => {
  it('показывает только порядок и сохраняет таблицу или случайно', () => {
    store.data = makeData({
      decks: [
        makeDeck({
          id: 'hiragana',
          name: 'Хирагана',
          builtin: true,
          system: true,
          defaultTemplate: 'kana',
        }),
      ],
      cards: [],
    })
    const deck = store.data.decks[0]
    store.update.mockClear()
    const onClose = vi.fn()

    render(<DeckSettingsForm deck={deck} onClose={onClose} />)

    expect(screen.getByText('deckSettings.kanaOrder')).toBeTruthy()
    expect(screen.queryByText('deckSettings.newCards')).toBeNull()
    expect(screen.queryByText('deckSettings.reviews')).toBeNull()

    fireEvent.click(screen.getByText('deckSettings.kanaOrderRandom'))
    fireEvent.click(screen.getByText('common.save'))

    const update = store.update.mock.calls[0][0] as (current: AppData) => AppData
    const next = update(store.data)
    expect(next.decks[0].settings?.sessionOrder).toBe('random')
    expect(next.decks[0].settings?.newPerDay).toBeNull()
    expect(next.decks[0].settings?.reviewLimit).toBeNull()
    expect(next.decks[0].settings?.sessionSize).toBeNull()
    expect(onClose).toHaveBeenCalled()
  })
})
