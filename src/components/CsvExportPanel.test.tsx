// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { CsvExportPanel } from './CsvExportPanel'
import { makeCard, makeData, makeDeck } from '../test/factories'
import type { AppData, KotobaApi } from '../types'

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

function chooseSelect(trigger: HTMLElement, optionText: string) {
  fireEvent.click(trigger)
  const option = screen
    .getAllByRole('option')
    .find((item) => (item.textContent ?? '').startsWith(optionText))
  if (!option) throw new Error(`Option not found: ${optionText}`)
  fireEvent.click(option)
}

const wordDeck = makeDeck({ id: 'words', name: 'Слова', defaultTemplate: 'word' })
const kanjiDeck = makeDeck({ id: 'kanji', name: 'Кандзи', defaultTemplate: 'kanji' })

beforeEach(() => {
  store.data = makeData({
    decks: [wordDeck, kanjiDeck],
    cards: [
      makeCard({
        id: 'word-1',
        deckId: 'words',
        template: 'word',
        front: '水',
        reading: 'mizu',
        meaning: 'вода',
      }),
      makeCard({
        id: 'kanji-1',
        deckId: 'kanji',
        template: 'kanji',
        front: '火',
        meaning: 'огонь',
        readings: [{ id: 'r1', kana: 'ひ', transcription: 'hi', type: 'kun' }],
      }),
    ],
  })
})

afterEach(() => {
  cleanup()
  delete window.kotoba
  vi.restoreAllMocks()
})

describe('CsvExportPanel', () => {
  it('экспортирует все карточки через Electron с BOM и заголовками', async () => {
    const exportText = vi.fn().mockResolvedValue('C:\\Users\\me\\kotoba-cards.csv')
    window.kotoba = { exportText } as unknown as KotobaApi
    render(<CsvExportPanel />)

    expect(screen.getByText('csvExport.count(2)')).toBeTruthy()
    fireEvent.click(screen.getByText('csvExport.export'))

    await waitFor(() => expect(exportText).toHaveBeenCalledTimes(1))
    const [content, title, filename] = exportText.mock.calls[0]
    expect(title).toBe('csvExport.exportDialog')
    expect(filename).toBe('kotoba-cards.csv')
    expect(content.startsWith('\uFEFF')).toBe(true)
    expect(content).toContain('template,front,reading,meaning,note,tags,mnemonic')
    expect(content).toContain('水')
    expect(content).toContain('火')
    expect(
      await screen.findByText(
        'csvExport.noticeExported(C:\\Users\\me\\kotoba-cards.csv)',
      ),
    ).toBeTruthy()
  })

  it('экспортирует выбранную колоду с её именем файла', async () => {
    const exportText = vi.fn().mockResolvedValue('C:\\Users\\me\\Слова.csv')
    window.kotoba = { exportText } as unknown as KotobaApi
    render(<CsvExportPanel />)

    chooseSelect(screen.getByLabelText('csvExport.target'), 'Слова')
    expect(screen.getByText('csvExport.count(1)')).toBeTruthy()
    fireEvent.click(screen.getByText('csvExport.export'))

    await waitFor(() => expect(exportText).toHaveBeenCalledTimes(1))
    const [content, , filename] = exportText.mock.calls[0]
    expect(filename).toBe('Слова.csv')
    expect(content).toContain('水')
    expect(content).not.toContain('火')
  })

  it('показывает ошибку, если сохранить файл не удалось', async () => {
    const exportText = vi.fn().mockRejectedValue(new Error('disk full'))
    window.kotoba = { exportText } as unknown as KotobaApi
    render(<CsvExportPanel />)

    fireEvent.click(screen.getByText('csvExport.export'))

    expect(await screen.findByText('csvExport.error')).toBeTruthy()
  })

  it('в браузере скачивает CSV как файл', async () => {
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})
    const createObjectURL = vi.fn().mockReturnValue('blob:cards')
    const revokeObjectURL = vi.fn()
    Object.assign(URL, { createObjectURL, revokeObjectURL })
    render(<CsvExportPanel />)

    fireEvent.click(screen.getByText('csvExport.export'))

    await waitFor(() => expect(click).toHaveBeenCalledTimes(1))
    expect(createObjectURL).toHaveBeenCalled()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:cards')
    expect(await screen.findByText('csvExport.noticeDownloaded')).toBeTruthy()
  })

  it('отключает экспорт, если карточек нет', () => {
    store.data = makeData({ decks: [wordDeck], cards: [] })
    render(<CsvExportPanel />)
    const button = screen.getByText('csvExport.export').closest('button') as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(screen.getByText('csvExport.count(0)')).toBeTruthy()
  })
})
