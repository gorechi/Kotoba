// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CustomStudy } from './CustomStudy'
import { makeCard, makeData, makeDeck, makeSrs } from '../test/factories'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown,
    update: vi.fn(),
    setSettings: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key, locale: { intl: 'en-US' } }),
}))

const NOW = Date.now()

beforeEach(() => {
  const learned = makeSrs({
    introduced: true,
    due: NOW + 86_400_000,
    interval: 10,
    lastRating: 'easy',
  })
  store.data = makeData({
    decks: [
      makeDeck({ id: 'kana', defaultTemplate: 'kana' }),
      makeDeck({ id: 'words', defaultTemplate: 'word' }),
    ],
    cards: [
      makeCard({ id: 'ne', deckId: 'kana', template: 'kana', front: 'ね', srs: learned }),
      makeCard({ id: 'ko', deckId: 'kana', template: 'kana', front: 'こ', srs: learned }),
      makeCard({ id: 'neko', deckId: 'words', template: 'word', front: 'ねこ' }),
    ],
    studySets: [
      {
        id: 'set-1',
        name: 'Мой набор',
        options: {
          deckId: 'all',
          status: 'all',
          kind: 'all',
          limit: 50,
          sessionSize: 0,
          order: 'random',
        },
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
  })
})

afterEach(() => {
  cleanup()
  store.update.mockClear()
  store.setSettings.mockClear()
})

describe('CustomStudy', () => {
  const noopBrowse = vi.fn(() => true)

  it('запускает готовый набор из изученных знаков', () => {
    const onStart = vi.fn(() => true)
    render(<CustomStudy onStart={onStart} onBrowse={noopBrowse} />)

    fireEvent.click(screen.getByText('customStudy.knownCharacters'))

    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({ knownCharsOnly: true }),
      'customStudy.knownCharacters',
    )
  })

  it('передаёт фильтр изученных знаков из конструктора', () => {
    const onStart = vi.fn(() => true)
    render(<CustomStudy onStart={onStart} onBrowse={noopBrowse} />)

    fireEvent.click(screen.getByText('customStudy.createTitle'))
    fireEvent.click(screen.getByLabelText('customStudy.knownCharsOnly'))
    fireEvent.click(screen.getByText('customStudy.start'))

    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({ knownCharsOnly: true }),
      'customStudy.knownCharacters',
    )
  })

  it('открывает свободный просмотр готового набора', () => {
    const onStart = vi.fn(() => true)
    const onBrowse = vi.fn(() => true)
    render(<CustomStudy onStart={onStart} onBrowse={onBrowse} />)

    fireEvent.click(
      screen.getByLabelText('customStudy.browse: customStudy.knownCharacters'),
    )

    expect(onBrowse).toHaveBeenCalledWith(
      expect.objectContaining({ knownCharsOnly: true }),
      'customStudy.knownCharacters',
    )
    expect(onStart).not.toHaveBeenCalled()
  })

  it('открывает свободный просмотр своего набора', () => {
    const onStart = vi.fn(() => true)
    const onBrowse = vi.fn(() => true)
    render(<CustomStudy onStart={onStart} onBrowse={onBrowse} />)

    fireEvent.click(screen.getByLabelText('customStudy.browse: Мой набор'))

    expect(onBrowse).toHaveBeenCalledWith(
      expect.objectContaining({ deckId: 'all', limit: 50 }),
      'Мой набор',
    )
    expect(onStart).not.toHaveBeenCalled()
  })

  it('открывает свободный просмотр из конструктора', () => {
    const onStart = vi.fn(() => true)
    const onBrowse = vi.fn(() => true)
    render(<CustomStudy onStart={onStart} onBrowse={onBrowse} />)

    fireEvent.click(screen.getByText('customStudy.createTitle'))
    fireEvent.click(screen.getByLabelText('customStudy.knownCharsOnly'))
    fireEvent.click(screen.getByRole('button', { name: 'customStudy.browse' }))

    expect(onBrowse).toHaveBeenCalledWith(
      expect.objectContaining({ knownCharsOnly: true }),
      'customStudy.knownCharacters',
    )
    expect(onStart).not.toHaveBeenCalled()
  })

  it('не вставляет статус между заголовком и наборами после обновления', () => {
    render(<CustomStudy onStart={vi.fn(() => true)} onBrowse={noopBrowse} />)

    fireEvent.click(screen.getByLabelText('customStudy.editSet'))
    fireEvent.click(screen.getByText('common.save'))

    const section = screen.getByText('customStudy.title').closest('section')
    const head = section?.querySelector('.section-head')
    expect(head?.nextElementSibling?.classList.contains('custom-study-group')).toBe(true)
  })

  it('показывает переключатель режима вместо кнопки создания', () => {
    render(<CustomStudy onStart={vi.fn(() => true)} onBrowse={noopBrowse} />)

    const head = screen.getByText('customStudy.title').closest('.section-head')
    expect(head?.querySelector('.mode-switch')).toBeTruthy()
    expect(screen.queryByText('customStudy.create')).toBeNull()

    fireEvent.click(screen.getByText('mode.writing'))
    expect(store.setSettings).toHaveBeenCalledWith({ studyMode: 'writing' })
  })
})
