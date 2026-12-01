// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CsvImport } from './CsvImport'

const { store } = vi.hoisted(() => ({
  store: {
    data: {
      decks: [],
      cards: [],
      settings: { defaultTranscription: 'romaji' },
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

afterEach(cleanup)

describe('CsvImport', () => {
  it('позволяет выбрать шаблон загружаемых карточек', () => {
    render(<CsvImport initialTemplate="word" />)

    const trigger = screen.getByLabelText('data.template')
    expect(trigger.textContent).toContain('word')

    fireEvent.click(trigger)
    expect(screen.getByRole('option', { name: 'verb' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'kanji' })).toBeTruthy()
  })
})
