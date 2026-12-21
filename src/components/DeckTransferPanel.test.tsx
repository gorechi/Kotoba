// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DeckTransferPanel } from './DeckTransferPanel'
import { makeCard, makeData, makeDeck, makeSrs } from '../test/factories'
import type { AppData, KotobaApi } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown as AppData,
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

function chooseSelect(trigger: HTMLElement, optionText: string) {
  fireEvent.click(trigger)
  const option = screen
    .getAllByRole('option')
    .find((item) => (item.textContent ?? '').startsWith(optionText))
  if (!option) throw new Error(`Option not found: ${optionText}`)
  fireEvent.click(option)
}

const baseDeck = makeDeck({
  id: 'words',
  name: 'Слова',
  defaultTemplate: 'word',
})

function transferFile(cards: AppData['cards']) {
  return {
    format: 'kotoba-deck',
    version: 1,
    deck: makeDeck({
      id: 'file-deck',
      name: 'Файл',
      defaultTemplate: 'word',
    }),
    cards: cards.map(({ srs: _srs, ...card }) => ({
      ...card,
      deckId: 'file-deck',
    })),
  }
}

async function openPreview(raw: unknown) {
  window.kotoba = {
    importData: vi.fn().mockResolvedValue({ data: raw }),
  } as unknown as KotobaApi
  render(<DeckTransferPanel />)
  fireEvent.click(screen.getByText('deckTransfer.import'))
  await waitFor(() => {
    expect(screen.getByText('deckTransfer.importPreviewTitle')).toBeTruthy()
  })
}

async function waitForDuplicates() {
  await waitFor(
    () => {
      expect(
        screen.getByRole('button', { name: 'deckTransfer.importConfirm' }),
      ).toBeTruthy()
      expect(
        (screen.getByRole('button', {
          name: 'deckTransfer.importConfirm',
        }) as HTMLButtonElement).disabled,
      ).toBe(false)
    },
    { timeout: 10000 },
  )
}

beforeEach(() => {
  store.data = makeData({
    decks: [baseDeck],
    cards: [],
  })
  store.update.mockReset()
  store.trackWork.mockReset()
})

afterEach(() => {
  cleanup()
  delete window.kotoba
})

describe('DeckTransferPanel: импорт колоды', () => {
  it('показывает шаблон, распределение карточек и дубли в предпросмотре', async () => {
    const existing = makeCard({
      id: 'water',
      deckId: 'words',
      template: 'word',
      front: '水',
      reading: 'mizu',
      meaning: 'вода',
    })
    store.data = makeData({
      decks: [baseDeck],
      cards: [existing],
    })
    await openPreview(
      transferFile([
        makeCard({ id: 'in-water', deckId: 'file-deck', template: 'word', front: '水', meaning: 'вода' }),
        makeCard({ id: 'in-fire', deckId: 'file-deck', template: 'word', front: '火', meaning: 'огонь' }),
      ]),
    )

    await waitFor(
      () => {
        expect(screen.getByText(/data\.duplicateOfDeck/)).toBeTruthy()
      },
      { timeout: 10000 },
    )
    expect(screen.getByText('word: 2')).toBeTruthy()
    expect(screen.getByText('deckTransfer.previewTemplate')).toBeTruthy()
    expect(screen.getByText(/data\.duplicateReasonExact/)).toBeTruthy()
  })

  it('добавляет только новые карточки в существующую колоду без сброса прогресса', async () => {
    const existing = makeCard({
      id: 'water',
      deckId: 'words',
      template: 'word',
      front: '水',
      reading: 'mizu',
      meaning: 'старая вода',
      order: 3,
      srs: makeSrs({ interval: 42 }),
    })
    store.data = makeData({
      decks: [baseDeck],
      cards: [existing],
    })
    await openPreview(
      transferFile([
        makeCard({ id: 'in-water', deckId: 'file-deck', template: 'word', front: '水', reading: 'mizu', meaning: 'новая вода' }),
        makeCard({ id: 'in-fire', deckId: 'file-deck', template: 'word', front: '火', meaning: 'огонь' }),
      ]),
    )
    await waitForDuplicates()

    fireEvent.click(screen.getByText('data.existingDeck'))
    fireEvent.click(screen.getByText('deckTransfer.selectNew'))
    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(checkboxes[0].checked).toBe(false)
    expect(checkboxes[1].checked).toBe(true)

    fireEvent.click(
      screen.getByRole('button', { name: 'deckTransfer.importConfirm' }),
    )
    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const updater = store.update.mock.calls.at(-1)?.[0] as (
      current: AppData,
    ) => AppData
    const next = updater(store.data)
    const updatedExisting = next.cards.find((card) => card.id === 'water')
    expect(updatedExisting).toMatchObject({
      meaning: 'старая вода',
      order: 3,
    })
    expect(updatedExisting?.srs).toEqual(existing.srs)
    const added = next.cards.find((card) => card.front === '火')
    expect(added).toMatchObject({
      deckId: 'words',
      order: 4,
    })
    expect(added?.id).not.toBe('in-fire')
    expect(added?.srs.interval).toBe(0)
  })

  it('обновляет дубли в существующей колоде по выбранному действию', async () => {
    const existing = makeCard({
      id: 'water',
      deckId: 'words',
      template: 'word',
      front: '水',
      reading: 'mizu',
      meaning: 'старая вода',
      order: 3,
      srs: makeSrs({ interval: 42, reps: 4 }),
    })
    store.data = makeData({
      decks: [baseDeck],
      cards: [existing],
    })
    await openPreview(
      transferFile([
        makeCard({ id: 'in-water', deckId: 'file-deck', template: 'word', front: '水', reading: 'mizu', meaning: 'новая вода' }),
        makeCard({ id: 'in-fire', deckId: 'file-deck', template: 'word', front: '火', meaning: 'огонь' }),
      ]),
    )
    await waitForDuplicates()

    fireEvent.click(screen.getByText('data.existingDeck'))
    chooseSelect(
      screen.getByLabelText('data.duplicateAction'),
      'data.duplicateUpdate',
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'deckTransfer.importConfirm' }),
    )
    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const updater = store.update.mock.calls.at(-1)?.[0] as (
      current: AppData,
    ) => AppData
    const next = updater(store.data)
    const updated = next.cards.find((card) => card.id === 'water')
    expect(updated).toMatchObject({
      id: 'water',
      deckId: 'words',
      order: 3,
      meaning: 'новая вода',
    })
    expect(updated?.srs).toEqual(existing.srs)
    expect(next.cards.find((card) => card.front === '火')).toMatchObject({
      deckId: 'words',
      order: 4,
    })
  })
})
