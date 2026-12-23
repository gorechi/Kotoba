// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Data } from './Data'

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('../components/CsvImport', () => ({
  CsvImport: ({ initialTemplate }: { initialTemplate: string }) => (
    <div data-testid="csv-import" data-template={initialTemplate} />
  ),
}))

vi.mock('../components/BackupPanel', () => ({
  BackupPanel: () => null,
}))
vi.mock('../components/DeckTransferPanel', () => ({
  DeckTransferPanel: () => null,
}))
vi.mock('../components/CsvExportPanel', () => ({
  CsvExportPanel: () => null,
}))
vi.mock('../components/TrashPanel', () => ({
  TrashPanel: () => null,
}))

afterEach(cleanup)

describe('Data', () => {
  it('открывает импорт слов в первой вкладке', () => {
    render(<Data />)

    expect(screen.getByRole('button', { name: 'data.tabWords' }).className).toContain(
      'active',
    )
    expect(screen.getByTestId('csv-import').dataset.template).toBe('word')
  })

  it('переключает на импорт кандзи', () => {
    render(<Data />)

    fireEvent.click(screen.getByRole('button', { name: 'data.tabKanji' }))
    expect(screen.getByTestId('csv-import').dataset.template).toBe('kanji')
  })
})
