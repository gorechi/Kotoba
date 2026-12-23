// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DeckDetail, Decks } from './Decks'
import { KanjiStudyProvider } from '../lib/study-launch'
import { makeCard, makeData, makeDeck } from '../test/factories'
import type { AppData, Deck } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown as AppData,
    update: vi.fn(),
    trackWork: vi.fn(),
    resetDeckProgress: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('../components/DeckCard', () => ({
  DeckCard: ({ deck }: { deck: Deck }) => (
    <div data-testid="deck-card">{deck.name}</div>
  ),
}))

vi.mock('../components/DeckForm', () => ({
  DeckForm: ({
    template,
    onClose,
  }: {
    template?: string
    onClose: () => void
  }) => (
    <div data-testid="deck-form" data-template={template}>
      <button type="button" onClick={onClose}>
        close
      </button>
    </div>
  ),
}))

vi.mock('../components/ModeSwitch', () => ({
  ModeSwitch: () => <div data-testid="mode-switch" />,
}))

vi.mock('../components/FitText', () => ({
  FitText: ({ text }: { text: string }) => <span>{text}</span>,
}))

const noop = () => {}

beforeEach(() => {
  store.data = makeData({
    cards: [],
    decks: [
      makeDeck({ id: 'kana', name: 'Хирагана', defaultTemplate: 'kana', builtin: true }),
      makeDeck({ id: 'kanji', name: 'Кандзи N5', defaultTemplate: 'kanji' }),
      makeDeck({ id: 'word', name: 'Слова', defaultTemplate: 'word' }),
      makeDeck({ id: 'verb', name: 'Глаголы', defaultTemplate: 'verb' }),
      makeDeck({ id: 'adjective', name: 'Прилагательные', defaultTemplate: 'adjective' }),
    ],
  })
  store.update.mockClear()
})

afterEach(cleanup)

describe('Decks', () => {
  it('показывает только колоды активной вкладки', () => {
    render(<Decks tab="kanji" onNavigate={noop} onStudy={noop} />)

    expect(screen.getByText('Кандзи N5')).toBeTruthy()
    expect(screen.queryByText('Хирагана')).toBeNull()
    expect(screen.queryByText('Слова')).toBeNull()
    expect(screen.getAllByRole('tab')).toHaveLength(6)
    expect(
      screen
        .getByRole('tab', { name: 'decks.tab.kanji' })
        .getAttribute('aria-selected'),
    ).toBe('true')
  })

  it('переключает вкладку через маршрут', () => {
    const onNavigate = vi.fn()
    render(<Decks tab="kana" onNavigate={onNavigate} onStudy={noop} />)

    fireEvent.click(screen.getByRole('tab', { name: 'decks.tab.word' }))

    expect(onNavigate).toHaveBeenCalledWith({ name: 'decks', tab: 'word' })
  })

  it('создаёт колоду с шаблоном активной вкладки', () => {
    render(<Decks tab="verb" onNavigate={noop} onStudy={noop} />)

    fireEvent.click(screen.getByText('decks.new'))
    expect(screen.getByTestId('deck-form').dataset.template).toBe('verb')
  })

  it('плитка создания открывает ту же форму с тем же шаблоном', () => {
    render(<Decks tab="adjective" onNavigate={noop} onStudy={noop} />)

    fireEvent.click(screen.getByText('home.newDeckTitle').closest('button')!)

    expect(screen.getByTestId('deck-form').dataset.template).toBe('adjective')
  })

  it('показывает пустую вкладку и плитку создания', () => {
    store.data = makeData({
      cards: [],
      decks: [makeDeck({ id: 'kana', name: 'Хирагана', defaultTemplate: 'kana' })],
    })

    render(<Decks tab="word" onNavigate={noop} onStudy={noop} />)

    expect(screen.getByText('decks.empty')).toBeTruthy()
    expect(screen.getByText('home.newDeckTitle')).toBeTruthy()
  })

  it('не предлагает создавать кана-колоду', () => {
    render(<Decks tab="kana" onNavigate={noop} onStudy={noop} />)

    expect(screen.getByText('Хирагана')).toBeTruthy()
    expect(screen.queryByText('decks.new')).toBeNull()
    expect(screen.queryByText('home.newDeckTitle')).toBeNull()
  })
})

describe('DeckDetail: свободный просмотр', () => {
  it('открывает просмотр колоды даже с приостановленной карточкой', () => {
    store.data = makeData({
      cards: [
        makeCard({ id: 'card-1', deckId: 'word', suspended: true }),
      ],
      decks: [makeDeck({ id: 'word', name: 'Слова', defaultTemplate: 'word' })],
    })
    const onBrowse = vi.fn()
    render(
      <DeckDetail
        deckId="word"
        onNavigate={noop}
        onStudy={noop}
        onBrowse={onBrowse}
      />,
    )

    const button = screen.getByText('deckDetail.browse').closest('button') as HTMLButtonElement
    expect(button.disabled).toBe(false)
    fireEvent.click(button)

    expect(onBrowse).toHaveBeenCalledWith('word')
  })

  it('не даёт открыть просмотр пустой колоды', () => {
    store.data = makeData({
      cards: [],
      decks: [makeDeck({ id: 'word', name: 'Слова', defaultTemplate: 'word' })],
    })
    render(
      <DeckDetail
        deckId="word"
        onNavigate={noop}
        onStudy={noop}
        onBrowse={noop}
      />,
    )

    const button = screen.getByText('deckDetail.browse').closest('button') as HTMLButtonElement
    expect(button.disabled).toBe(true)
  })
})

describe('DeckDetail: сессия слов с кандзи из строки', () => {
  it('ставит чтение и письмо справа от озвучки и запускает нужный режим', () => {
    store.data = makeData({
      decks: [
        makeDeck({ id: 'kanji', name: 'Кандзи', defaultTemplate: 'kanji' }),
        makeDeck({ id: 'word', name: 'Слова', defaultTemplate: 'word' }),
      ],
      cards: [
        makeCard({ id: 'kanji-water', deckId: 'kanji', template: 'kanji', front: '水' }),
        makeCard({ id: 'kanji-fire', deckId: 'kanji', template: 'kanji', front: '火' }),
        makeCard({
          id: 'word-wednesday',
          deckId: 'word',
          template: 'word',
          front: '水曜',
          kanjiForm: '水曜',
        }),
      ],
    })
    const launch = vi.fn(() => true)
    render(
      <KanjiStudyProvider value={launch}>
        <DeckDetail
          deckId="kanji"
          onNavigate={noop}
          onStudy={noop}
          onBrowse={noop}
        />
      </KanjiStudyProvider>,
    )

    const waterRow = [...document.querySelectorAll('.card-row')].find(
      (row) => row.querySelector('.row-front')?.textContent?.trim() === '水',
    ) as HTMLElement
    const frontChildren = [...(waterRow.querySelector('.row-front') as HTMLElement).children]
    expect(frontChildren[0].getAttribute('aria-label')).toBe('session.listen')
    expect(frontChildren[1].className).toBe('row-study-actions')
    const reading = waterRow.querySelector(
      'button[aria-label="kanjiForm.studyReading"]',
    ) as HTMLButtonElement
    const writing = waterRow.querySelector(
      'button[aria-label="kanjiForm.studyWriting"]',
    ) as HTMLButtonElement
    expect(reading.disabled).toBe(false)
    expect(writing.disabled).toBe(false)
    const actions = waterRow.querySelector('.row-actions') as HTMLElement
    expect(actions.children[0].className).toBe('row-action-divider')

    fireEvent.click(reading)
    expect(launch).toHaveBeenLastCalledWith('水', 'reading')
    fireEvent.click(writing)
    expect(launch).toHaveBeenLastCalledWith('水', 'writing')

    const fireRow = [...document.querySelectorAll('.card-row')].find(
      (row) => row.querySelector('.row-front')?.textContent?.trim() === '火',
    ) as HTMLElement
    const fireReading = fireRow.querySelector(
      'button[aria-label="kanjiForm.studyReading"]',
    ) as HTMLButtonElement
    expect(fireReading.disabled).toBe(true)
    expect(fireRow.querySelector('.row-study-actions')).toBeTruthy()
  })

  it('делает иконки справа от озвучки неактивными без провайдера запуска', () => {
    store.data = makeData({
      decks: [makeDeck({ id: 'kanji', name: 'Кандзи', defaultTemplate: 'kanji' })],
      cards: [
        makeCard({ id: 'kanji-water', deckId: 'kanji', template: 'kanji', front: '水' }),
        makeCard({
          id: 'word-wednesday',
          deckId: 'kanji',
          template: 'word',
          front: '水曜',
          kanjiForm: '水曜',
        }),
      ],
    })
    render(
      <DeckDetail
        deckId="kanji"
        onNavigate={noop}
        onStudy={noop}
        onBrowse={noop}
      />,
    )
    expect(
      (
        screen.getByRole('button', {
          name: 'kanjiForm.studyReading',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
  })
})

describe('Decks: кандзи без карточек', () => {
  it('показывает полосу на вкладке кандзи и открывает обзор', () => {
    const onNavigate = vi.fn()
    store.data = makeData({
      decks: [makeDeck({ id: 'kanji', defaultTemplate: 'kanji' })],
      cards: [
        makeCard({ id: 'water', template: 'word', front: '水' }),
        makeCard({ id: 'swim', template: 'verb', front: '水泳' }),
      ],
    })
    render(<Decks tab="kanji" onNavigate={onNavigate} onStudy={noop} />)

    const strip = screen.getByText('unknownKanji.title').closest('button') as HTMLButtonElement
    expect(strip.textContent).toContain('unknownKanji.stripMeta')
    fireEvent.click(strip)
    expect(onNavigate).toHaveBeenCalledWith({ name: 'unknownKanji' })
  })

  it('не показывает полосу на других вкладках и когда кандзи без карточек нет', () => {
    store.data = makeData({
      decks: [makeDeck({ id: 'kanji', defaultTemplate: 'kanji' })],
      cards: [
        makeCard({ id: 'water', template: 'word', front: '水' }),
        makeCard({ id: 'kanji-water', template: 'kanji', front: '水' }),
      ],
    })
    const { rerender } = render(<Decks tab="word" onNavigate={noop} onStudy={noop} />)
    expect(screen.queryByText('unknownKanji.title')).toBeNull()

    rerender(<Decks tab="kanji" onNavigate={noop} onStudy={noop} />)
    expect(screen.queryByText('unknownKanji.title')).toBeNull()

    store.data = makeData({
      decks: [makeDeck({ id: 'kanji', defaultTemplate: 'kanji' })],
      cards: [makeCard({ id: 'water', template: 'word', front: '水' })],
    })
    rerender(<Decks tab="kanji" onNavigate={noop} onStudy={noop} />)
    expect(screen.getByText('unknownKanji.title')).toBeTruthy()
  })
})
