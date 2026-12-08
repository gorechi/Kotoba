// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
  it('выбирает шаблон уже после загрузки файла', async () => {
    render(<CsvImport initialTemplate="word" />)

    expect(screen.queryByLabelText('data.template')).toBeNull()

    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['front,meaning\nね,кошка'], 'cards.csv', {
      type: 'text/csv',
    })
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getByLabelText('data.template')).toBeTruthy()
    })

    const trigger = screen.getByLabelText('data.template')
    expect(trigger.textContent).toContain('word')

    fireEvent.click(trigger)
    expect(screen.getByRole('option', { name: 'verb' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'kanji' })).toBeTruthy()
  })
})
