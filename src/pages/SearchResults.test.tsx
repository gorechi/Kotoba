// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { TextDocument } from '../types'
import { SearchResults } from './SearchResults'
import { makeCard, makeData, makeDeck } from '../test/factories'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown,
    update: vi.fn(),
    trackWork: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key, locale: { intl: 'en-US' } }),
}))

function makeText(patch: Partial<TextDocument> = {}): TextDocument {
  return {
    id: 'text-1',
    title: 'Урок',
    body: 'ねこが すわっています。',
    marks: [],
    translations: [],
    glosses: [],
    createdAt: 100,
    ...patch,
  }
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  store.data = makeData({
    decks: [
      makeDeck({ id: 'deck-1' }),
      makeDeck({ id: 'deck-system', name: 'Система', system: true }),
    ],
    cards: [
      makeCard({ id: 'card-1', deckId: 'deck-1', front: 'ねこ', reading: 'neko', meaning: 'кошка' }),
      makeCard({ id: 'card-2', deckId: 'deck-1', front: 'いぬ', reading: 'inu', meaning: 'собака' }),
      makeCard({ id: 'card-3', deckId: 'deck-system', front: 'あ', template: 'kana' }),
    ],
    texts: [
      makeText(),
      makeText({ id: 'text-2', title: 'Прогулка', body: 'いぬと さんぽ。', createdAt: 200 }),
    ],
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('SearchResults', () => {
  it('находит карточки и тексты по запросу', () => {
    render(<SearchResults query="ねこ" />)

    expect(screen.getByText('search.cards')).toBeTruthy()
    expect(screen.getByText('search.texts')).toBeTruthy()
    expect(screen.getByText('ねこ')).toBeTruthy()
    expect(screen.getByText('Урок')).toBeTruthy()
    expect(screen.queryByText('いぬ')).toBeNull()
    expect(screen.queryByText('Прогулка')).toBeNull()
  })

  it('ищет по телу текста, а не только по заголовку', () => {
    render(<SearchResults query="すわって" />)

    expect(screen.getByText('Урок')).toBeTruthy()
    expect(screen.getByText('search.noCards')).toBeTruthy()
  })

  it('находит текст по словоформе, показывает причину и подсвечивает совпадение', async () => {
    store.data = makeData({
      texts: [
        makeText({ id: 'eat', title: 'Еда', body: '毎日食べた。', createdAt: 100 }),
      ],
    })
    render(<SearchResults query="食べました" />)

    expect(
      await screen.findByText('Еда', {}, { timeout: 10000 }),
    ).toBeTruthy()
    expect(document.querySelector('.search-highlight')?.textContent).toBe('食べた')
    expect(screen.getByText('search.matchedByLemma')).toBeTruthy()
  })

  it('не находит текст только по подстроке японского запроса', async () => {
    store.data = makeData({
      texts: [
        makeText({ id: 'food', title: 'Еда', body: '食べ物。', createdAt: 100 }),
      ],
    })
    render(<SearchResults query="食べ" />)

    await waitFor(() => expect(screen.queryByText('Еда')).toBeNull(), {
      timeout: 10000,
    })
    expect(screen.getByText('search.noTexts')).toBeTruthy()
  })

  it('находит карточку по словоформе и показывает причину совпадения', async () => {
    store.data = makeData({
      cards: [
        makeCard({ id: 'eat', front: '食べる', template: 'verb' }),
        makeCard({ id: 'food', front: '食べ物', template: 'word' }),
      ],
      texts: [],
    })
    render(<SearchResults query="食べました" />)

    expect(
      await screen.findByText('食べる', {}, { timeout: 10000 }),
    ).toBeTruthy()
    expect(screen.queryByText('食べ物')).toBeNull()
    expect(screen.getByText('search.matchedByLemma')).toBeTruthy()
  })

  it('показывает пустые состояния', () => {
    render(<SearchResults query="zzz" />)

    expect(screen.getByText('search.noCards')).toBeTruthy()
    expect(screen.getByText('search.noTexts')).toBeTruthy()
  })

  it('подсказывает начать ввод при пустом запросе', () => {
    render(<SearchResults query="  " />)

    expect(screen.getByText('search.hint')).toBeTruthy()
    expect(document.querySelector('.search-section')).toBeNull()
  })

  it('открывает карточку, а из неё — редактирование', () => {
    render(<SearchResults query="ねこ" />)

    fireEvent.click(screen.getByLabelText('search.previewCard: ねこ'))
    expect(screen.getByText('browser.previewTitle')).toBeTruthy()

    fireEvent.click(screen.getByText('search.editCard'))
    const front = screen.getByLabelText('cardForm.front') as HTMLInputElement
    expect(front.value).toBe('ねこ')
  })

  it('не предлагает редактировать системную карточку', () => {
    render(<SearchResults query="あ" />)

    expect(screen.queryByLabelText('search.editCard: あ')).toBeNull()
    fireEvent.click(screen.getByLabelText('search.previewCard: あ'))
    expect(screen.getByText('browser.previewTitle')).toBeTruthy()
    expect(screen.queryByText('search.editCard')).toBeNull()
  })

  it('открывает текст в форме чтения и возвращает к результатам', () => {
    render(<SearchResults query="ねこ" />)

    fireEvent.click(screen.getByText('Урок'))
    expect(document.querySelector('.text-reader-page')).toBeTruthy()

    fireEvent.click(screen.getByText('texts.back'))
    expect(screen.getByText('search.cards')).toBeTruthy()
    expect(screen.getByText('Урок')).toBeTruthy()
  })
})
