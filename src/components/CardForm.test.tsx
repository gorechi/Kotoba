// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CardForm } from './CardForm'

const { store } = vi.hoisted(() => ({
  store: {
    data: {
      decks: [],
      cards: [],
      settings: { defaultTranscription: 'romaji', duplicateAction: 'ask' },
    },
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

vi.mock('./FitText', () => ({
  FitText: () => null,
}))

afterEach(() => {
  cleanup()
  store.update.mockClear()
})

describe('CardForm', () => {
  it('помечает обязательное поле и не подписывает остальные «необязательно»', () => {
    render(<CardForm deckId="deck-1" onClose={() => {}} />)

    const dialog = screen.getByRole('dialog')
    const required = dialog.querySelectorAll('.field.is-required')

    expect(required.length).toBe(1)
    expect(dialog.querySelector('.field.is-required input')?.id).toBe('card-front')
    expect(dialog.textContent).not.toContain('common.optional')
  })

  it('не показывает пояснение под тегами', () => {
    render(<CardForm deckId="deck-1" onClose={() => {}} />)

    expect(screen.getByRole('dialog').textContent).not.toContain('cardForm.tagsHint')
  })

  it('использует свой выпадающий список для JLPT', () => {
    render(<CardForm deckId="deck-1" onClose={() => {}} />)

    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelector('select')).toBeNull()
    expect(dialog.querySelector('#card-jlpt')?.closest('.select')).toBeTruthy()
  })

  it('показывает выбранный шаблон и его поля', () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        onClose={() => {}}
      />,
    )

    expect(screen.getByLabelText('cardForm.template')).toBeTruthy()
    expect(screen.getByText('kanjiForm.readings')).toBeTruthy()
    expect(
      document.querySelector('#card-front')?.classList.contains('jp-input'),
    ).toBe(true)
  })

  it('сохраняет шаблон новой карточки', () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('kanjiForm.kanji'), {
      target: { value: '水' },
    })
    fireEvent.change(screen.getByLabelText('kanjiForm.meaning'), {
      target: { value: 'вода' },
    })
    fireEvent.click(screen.getByText('kanjiForm.add'))

    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: { template: string }[]
    }
    const next = update(store.data)
    expect(next.cards[0].template).toBe('kanji')
  })
})
