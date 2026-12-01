// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DeckForm } from './DeckForm'

const { store } = vi.hoisted(() => ({
  store: {
    data: { decks: [], cards: [] },
    update: vi.fn(),
    trackWork: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

afterEach(() => {
  cleanup()
  store.update.mockClear()
})

describe('DeckForm', () => {
  it('показывает шаблон по умолчанию и сохраняет его в новой колоде', () => {
    render(
      <DeckForm template="verb" onClose={() => {}} />,
    )

    expect(screen.getByLabelText('deckForm.template').textContent).toContain('verb')

    fireEvent.change(screen.getByLabelText('deckForm.name'), {
      target: { value: 'Глаголы' },
    })
    fireEvent.click(screen.getByText('deckForm.create'))

    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      decks: { defaultTemplate: string }[]
    }
    const next = update(store.data)
    expect(next.decks[0].defaultTemplate).toBe('verb')
  })
})
