// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { Session } from './Session'
import { speakJa } from '../lib/tts'
import { makeCard, makeData, makeDeck, makeSettings } from '../test/factories'
import type { AppData, Card, QueueItem } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown as AppData,
    rateCard: vi.fn(),
    undoRating: vi.fn(),
    update: vi.fn(),
    setSettings: vi.fn(),
    trackWork: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('../lib/tts', () => ({
  speakJa: vi.fn(),
  ttsAutoplayEnabled: () => false,
}))

vi.mock('./FitText', () => ({
  FitText: ({
    text,
    content,
    className,
  }: {
    text: string
    content?: ReactNode
    className?: string
  }) => <div className={className}>{content ?? text}</div>,
}))

const wordCard = (id: string, overrides: Partial<Card> = {}): Card =>
  makeCard({
    id,
    deckId: 'deck-1',
    template: 'word',
    front: '食べる',
    kanaForm: 'たべる',
    reading: 'taberu',
    meaning: 'есть',
    ...overrides,
  })

function setup(options: {
  cards?: Card[]
  onClose?: () => void
}) {
  const cards = options.cards ?? [
    wordCard('word-1'),
    wordCard('word-2', {
      front: '飲む',
      kanaForm: 'のむ',
      reading: 'nomu',
      meaning: 'пить',
      suspended: true,
    }),
  ]
  store.data = makeData({
    decks: [makeDeck({ id: 'deck-1', name: 'Слова' })],
    cards,
    settings: makeSettings({ readingInput: true }),
  })
  const items: QueueItem[] = cards.map((card) => ({
    cardId: card.id,
    isNew: false,
  }))
  return render(
    <Session
      deckId="deck-1"
      items={items}
      mode="reading"
      browse
      onClose={options.onClose ?? (() => {})}
    />,
  )
}

const frontText = () =>
  document.querySelector('.face-front .kana-front')?.textContent
const flashcard = () => document.querySelector('.flashcard') as HTMLElement

beforeEach(() => {
  vi.mocked(speakJa).mockReset()
  store.rateCard.mockReset()
  store.undoRating.mockReset()
  store.update.mockReset()
  store.setSettings.mockReset()
  store.trackWork.mockReset()
})

afterEach(cleanup)

describe('Session: свободный просмотр', () => {
  it('не показывает оценки, прогресс, таймер, ввод и инструменты правки', () => {
    setup({})

    expect(screen.getByText('session.modeBrowse')).toBeTruthy()
    expect(screen.getByText('1 / 2')).toBeTruthy()
    expect(frontText()).toBe('食べる')
    expect(document.querySelector('.session-progress')).toBeNull()
    expect(document.querySelector('.session-done')).toBeNull()
    expect(screen.queryByText('session.showAnswer')).toBeNull()
    expect(screen.queryByText('session.ratings.good')).toBeNull()
    expect(screen.queryByRole('button', { name: 'session.answerInput' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'session.editCard' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'session.suspend' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'session.mnemonicAdd' })).toBeNull()
    expect(screen.queryByText('session.newBadge')).toBeNull()
  })

  it('переворачивает карточку и листает вперёд-назад', () => {
    setup({})

    fireEvent.click(flashcard())
    expect(flashcard().classList.contains('flipped')).toBe(true)
    expect(document.querySelector('.answer-reading')?.textContent).toBe('taberu')

    fireEvent.click(screen.getByRole('button', { name: 'session.browseHide' }))
    expect(flashcard().classList.contains('flipped')).toBe(false)

    const prev = screen.getByRole('button', { name: 'session.browsePrev' }) as HTMLButtonElement
    const next = screen.getByRole('button', { name: 'session.browseNext' }) as HTMLButtonElement
    expect(prev.disabled).toBe(true)
    expect(next.disabled).toBe(false)

    fireEvent.click(next)
    expect(screen.getByText('2 / 2')).toBeTruthy()
    expect(frontText()).toBe('飲む')
    expect(flashcard().classList.contains('flipped')).toBe(false)
    expect(prev.disabled).toBe(false)
    expect(next.disabled).toBe(true)

    fireEvent.click(prev)
    expect(screen.getByText('1 / 2')).toBeTruthy()
    expect(frontText()).toBe('食べる')
  })

  it('управляется клавиатурой и не меняет SRS', () => {
    const onClose = vi.fn()
    setup({ onClose })

    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(screen.getByText('2 / 2')).toBeTruthy()
    expect(frontText()).toBe('飲む')

    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(screen.getByText('1 / 2')).toBeTruthy()

    fireEvent.keyDown(document.body, { key: ' ' })
    expect(flashcard().classList.contains('flipped')).toBe(true)

    fireEvent.keyDown(document.body, { key: 's' })
    expect(speakJa).toHaveBeenCalledWith('食べる')

    fireEvent.keyDown(document.body, { key: '3' })
    expect(store.rateCard).not.toHaveBeenCalled()

    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(store.rateCard).not.toHaveBeenCalled()
    expect(store.update).not.toHaveBeenCalled()
    expect(store.setSettings).not.toHaveBeenCalled()
    expect(store.trackWork).not.toHaveBeenCalled()
  })
})
