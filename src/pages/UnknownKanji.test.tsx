// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { UnknownKanji } from './UnknownKanji'
import { makeCard, makeData, makeDeck } from '../test/factories'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown,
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

vi.mock('../components/CardForm', () => ({
  CardForm: (props: {
    initialFront?: string
    initialTemplate?: string
    deckTemplates?: string[]
    allowedTemplates?: string[]
  }) => (
    <div
      data-testid="card-form"
      data-front={props.initialFront}
      data-template={props.initialTemplate}
      data-decks={(props.deckTemplates ?? []).join(',')}
      data-allowed={(props.allowedTemplates ?? []).join(',')}
    />
  ),
}))

vi.mock('../components/CardPreview', () => ({
  CardPreview: ({
    card,
    onClose,
  }: {
    card: { front: string }
    onClose: () => void
  }) => (
    <div data-testid="card-preview">
      {card.front}
      <button type="button" onClick={onClose}>
        close
      </button>
    </div>
  ),
}))

beforeEach(() => {
  store.data = makeData({
    decks: [
      makeDeck({ id: 'words', defaultTemplate: 'word' }),
      makeDeck({ id: 'kanji-deck', defaultTemplate: 'kanji' }),
    ],
    cards: [
      makeCard({
        id: 'water',
        deckId: 'words',
        template: 'word',
        front: '水',
        meaning: 'вода',
        createdAt: 1,
      }),
      makeCard({
        id: 'swim',
        deckId: 'words',
        template: 'verb',
        front: '水泳',
        meaning: 'плавание',
        createdAt: 2,
      }),
      makeCard({
        id: 'fire-word',
        deckId: 'words',
        template: 'word',
        front: '火事',
        meaning: 'пожар',
        createdAt: 3,
      }),
      makeCard({
        id: 'fire',
        deckId: 'kanji-deck',
        template: 'kanji',
        front: '火',
        createdAt: 4,
      }),
    ],
  })
})

afterEach(cleanup)

describe('UnknownKanji', () => {
  it('показывает кандзи без карточек, число слов и сводку', () => {
    render(<UnknownKanji onNavigate={vi.fn()} />)

    expect(screen.getByText('unknownKanji.title')).toBeTruthy()
    expect(screen.getByText('unknownKanji.summaryKanji(3)')).toBeTruthy()
    expect(screen.getByText('unknownKanji.summaryWords(3)')).toBeTruthy()

    const rows = [...document.querySelectorAll('.unknown-kanji-row')]
    expect(rows).toHaveLength(3)
    expect(rows[0].textContent).toContain('水')
    expect(rows[0].textContent).toContain('unknownKanji.wordCount(2)')
    expect(rows[0].textContent).toContain('вода')
    expect(rows[0].textContent).toContain('плавание')
    expect(rows[1].textContent).toContain('泳')
    expect(rows[1].textContent).toContain('unknownKanji.wordCount(1)')
    expect(rows[2].textContent).toContain('事')
  })

  it('открывает модалку со словами выбранного кандзи', () => {
    const onNavigate = vi.fn()
    render(<UnknownKanji onNavigate={onNavigate} />)

    fireEvent.click(screen.getByLabelText('unknownKanji.showWordsAria(水)'))
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('unknownKanji.wordsTitle(水)')
    expect(dialog.textContent).toContain('unknownKanji.wordCount(2)')
    expect(dialog.textContent).toContain('水')
    expect(dialog.textContent).toContain('水泳')
    expect(dialog.textContent).toContain('плавание')
    expect(onNavigate).not.toHaveBeenCalled()

    fireEvent.click(screen.getByText('common.close'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('открывает форму создания карточки кандзи', () => {
    render(<UnknownKanji onNavigate={vi.fn()} />)

    fireEvent.click(screen.getByLabelText('unknownKanji.createCardAria(水)'))
    const form = screen.getByTestId('card-form')
    expect(form.dataset.front).toBe('水')
    expect(form.dataset.template).toBe('kanji')
    expect(form.dataset.decks).toBe('kanji')
    expect(form.dataset.allowed).toBe('kanji')
  })

  it('ищет по кандзи, слову и переводу', () => {
    render(<UnknownKanji onNavigate={vi.fn()} />)
    const search = screen.getByLabelText('unknownKanji.searchLabel')

    fireEvent.change(search, { target: { value: 'вода' } })
    let rows = [...document.querySelectorAll('.unknown-kanji-row')]
    expect(rows).toHaveLength(1)
    expect(rows[0].textContent).toContain('水')

    fireEvent.change(search, { target: { value: '火' } })
    rows = [...document.querySelectorAll('.unknown-kanji-row')]
    expect(rows).toHaveLength(1)
    expect(rows[0].textContent).toContain('火事')

    fireEvent.change(search, { target: { value: 'нет такого' } })
    expect(document.querySelectorAll('.unknown-kanji-row')).toHaveLength(0)
    expect(screen.getByText('unknownKanji.emptyFiltered')).toBeTruthy()
  })

  it('открывает предпросмотр слова по примеру', () => {
    render(<UnknownKanji onNavigate={vi.fn()} />)

    fireEvent.click(screen.getByLabelText('unknownKanji.openWordAria(水)'))
    expect(screen.getByTestId('card-preview').textContent).toContain('水')
    expect(document.querySelectorAll('.unknown-kanji-row')).toHaveLength(3)
  })

  it('показывает спокойное пустое состояние, когда все кандзи с карточками', () => {
    store.data = makeData({
      decks: [makeDeck({ id: 'kanji-deck', defaultTemplate: 'kanji' })],
      cards: [
        makeCard({ id: 'water', template: 'word', front: '水' }),
        makeCard({ id: 'water-kanji', template: 'kanji', front: '水' }),
      ],
    })
    render(<UnknownKanji onNavigate={vi.fn()} />)

    expect(screen.getByText('unknownKanji.emptyTitle')).toBeTruthy()
    expect(document.querySelectorAll('.unknown-kanji-row')).toHaveLength(0)
  })
})
