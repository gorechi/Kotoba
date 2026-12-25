// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { Session } from './Session'
import { makeCard, makeData, makeDeck, makeSettings, makeSrs } from '../test/factories'
import type { AppData, Card, QueueItem, RatingUndo } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown as AppData,
    rateCard: vi.fn(),
    undoRating: vi.fn(),
    update: vi.fn(),
    setSettings: vi.fn(),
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
  FitText: ({ text, content }: { text: string; content?: ReactNode }) =>
    content ?? text,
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

const knownKanjiCard = (front: string): Card =>
  makeCard({
    id: `kanji-${front}`,
    deckId: 'deck-1',
    template: 'kanji',
    front,
    readings: [{ id: 'reading-1', kana: 'しょく', transcription: 'shoku' }],
    srs: makeSrs({
      introduced: true,
      due: Date.now() + 86_400_000,
      interval: 10,
      lastRating: 'easy',
    }),
  })

function setup(options: {
  cards?: Card[]
  items?: QueueItem[]
  mode?: 'reading' | 'writing'
  readingInput?: boolean
  furigana?: 'off' | 'button' | 'always'
  furiganaUnknownOnly?: boolean
  onClose?: () => void
}) {
  const cards = options.cards ?? [wordCard('word-1')]
  store.data = makeData({
    decks: [makeDeck({ id: 'deck-1', name: 'Слова' })],
    cards,
    settings: makeSettings({
      readingInput: options.readingInput ?? true,
      furigana: options.furigana ?? 'off',
      furiganaUnknownOnly: options.furiganaUnknownOnly ?? false,
    }),
  })
  const items = options.items ?? cards.map((card) => ({ cardId: card.id, isNew: false }))
  return render(
    <Session
      deckId="deck-1"
      items={items}
      mode={options.mode ?? 'reading'}
      onClose={options.onClose ?? (() => {})}
    />,
  )
}

const answerInput = () => screen.getByPlaceholderText('session.answerPlaceholder') as HTMLInputElement

beforeEach(() => {
  store.rateCard.mockReset()
  store.rateCard.mockImplementation(
    (cardId: string): RatingUndo => ({
      cardId,
      srs: makeSrs(),
      suspended: false,
      autoPaused: false,
      historyKey: '2026-01-15',
      day: null,
    }),
  )
  store.undoRating.mockReset()
  store.update.mockReset()
  store.setSettings.mockReset()
  store.setSettings.mockImplementation((patch: { readingInput?: boolean }) => {
    store.data = {
      ...store.data,
      settings: { ...store.data.settings, ...patch },
    }
  })
})

afterEach(cleanup)

describe('Session: ввод ответа', () => {
  it('включает ввод ответа иконкой клавиатуры и запоминает состояние', () => {
    const view = setup({ readingInput: false })

    expect(screen.queryByPlaceholderText('session.answerPlaceholder')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'session.answerInput' }))
    expect(store.setSettings).toHaveBeenCalledWith({ readingInput: true })

    view.rerender(
      <Session
        deckId="deck-1"
        items={[{ cardId: 'word-1', isNew: false }]}
        mode="reading"
        onClose={() => {}}
      />,
    )
    expect(screen.getByPlaceholderText('session.answerPlaceholder')).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'session.answerInput' }).getAttribute('aria-pressed'),
    ).toBe('true')
  })

  it('проверяет верный ответ и ставит «Хорошо» с отметкой правильного ввода', async () => {
    setup({})

    const input = answerInput()
    expect(document.activeElement).toBe(input)
    fireEvent.change(input, { target: { value: 'taberu' } })
    fireEvent.click(screen.getByRole('button', { name: 'session.checkAnswer' }))

    expect(screen.getByText('session.resultCorrect')).toBeTruthy()
    expect(screen.getAllByText('есть').length).toBeGreaterThan(0)
    expect(store.rateCard).not.toHaveBeenCalled()

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: /session\.next/ }),
      )
    })

    fireEvent.click(screen.getByRole('button', { name: /session\.next/ }))
    expect(store.rateCard).toHaveBeenCalledWith(
      'word-1',
      'good',
      expect.any(Number),
      'reading',
      { correct: true },
    )
  })

  it('отправляет ответ по Enter и переворачивает карточку без второй карточки ответа', () => {
    setup({})
    const input = answerInput()
    fireEvent.change(input, { target: { value: 'табэру' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(screen.getByText('session.resultCorrect')).toBeTruthy()
    expect(document.querySelector('.flashcard')?.className).toContain('flipped')
    expect(document.querySelector('.face-back')?.className).toContain('answer-correct')
    expect(document.querySelector('.answer-result')).toBeNull()
  })

  it('при опечатке показывает «Почти верно» и ставит «Снова» по умолчанию', () => {
    setup({})
    const input = answerInput()
    fireEvent.change(input, { target: { value: 'taberi' } })
    fireEvent.click(screen.getByRole('button', { name: 'session.checkAnswer' }))

    expect(screen.getByText('session.resultAlmost')).toBeTruthy()
    expect(document.querySelector('.face-back')?.className).toContain('answer-wrong')
    expect(document.querySelector('.answer-back-compare')).toBeNull()
    expect(document.querySelector('.answer-reading .answer-diff-mismatch')?.textContent).toBe('u')
    expect(document.querySelector('.rate-again')?.className).toContain('suggested')
    fireEvent.click(screen.getByRole('button', { name: /session\.next/ }))

    expect(store.rateCard).toHaveBeenCalledWith(
      'word-1',
      'again',
      expect.any(Number),
      'reading',
      { correct: false },
    )
  })

  it('позволяет вручную поставить другую оценку, но статистика ввода остаётся неверной', () => {
    setup({})
    fireEvent.change(answerInput(), { target: { value: 'табэри' } })
    fireEvent.click(screen.getByRole('button', { name: 'session.checkAnswer' }))

    fireEvent.click(screen.getByText('session.ratings.good'))
    expect(store.rateCard).toHaveBeenCalledWith(
      'word-1',
      'good',
      expect.any(Number),
      'reading',
      { correct: false },
    )
  })

  it('проверяет ответ клавишами 1–4 только после проверки', () => {
    setup({})
    const input = answerInput()
    fireEvent.keyDown(input, { key: '3' })
    expect(store.rateCard).not.toHaveBeenCalled()

    fireEvent.change(input, { target: { value: 'taberu' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.keyDown(document.body, { key: '3' })
    expect(store.rateCard).toHaveBeenCalledWith(
      'word-1',
      'good',
      expect.any(Number),
      'reading',
      { correct: true },
    )
  })

  it('«Показать ответ» даёт самооценку без записи попытки ввода', () => {
    setup({})
    fireEvent.click(screen.getByRole('button', { name: 'session.showAnswer' }))
    expect(document.querySelector('.flashcard')?.className).toContain('flipped')
    expect(screen.queryByText('session.resultCorrect')).toBeNull()

    fireEvent.click(screen.getByText('session.ratings.good'))
    expect(store.rateCard).toHaveBeenCalledWith(
      'word-1',
      'good',
      expect.any(Number),
      'reading',
      undefined,
    )
  })

  it('Escape очищает ввод, затем снимает фокус, затем закрывает сессию', () => {
    const onClose = vi.fn()
    setup({ onClose })
    const input = answerInput()
    input.focus()
    fireEvent.change(input, { target: { value: 'taberu' } })

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(document.activeElement).not.toBe(input)
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('показывает точность ввода в итогах сессии', () => {
    setup({})
    fireEvent.change(answerInput(), { target: { value: 'taberu' } })
    fireEvent.keyDown(answerInput(), { key: 'Enter' })
    fireEvent.click(screen.getByRole('button', { name: /session\.next/ }))

    expect(screen.getByText('session.inputAccuracy')).toBeTruthy()
    expect(screen.getByText('100%')).toBeTruthy()
  })

  it('добавляет карточку в разбор ошибок даже при ручной оценке «Хорошо»', () => {
    setup({})
    fireEvent.change(answerInput(), { target: { value: 'табэри' } })
    fireEvent.click(screen.getByRole('button', { name: 'session.checkAnswer' }))
    fireEvent.click(screen.getByText('session.ratings.good'))

    expect(screen.getByText('session.mistakesTitle')).toBeTruthy()
  })

  it('отменяет оценку и восстанавливает карточку с введённым ответом', () => {
    const second = wordCard('word-2', {
      front: '飲む',
      kanaForm: 'のむ',
      reading: 'nomu',
      meaning: 'пить',
    })
    setup({ cards: [wordCard('word-1'), second] })

    fireEvent.change(answerInput(), { target: { value: 'taberu' } })
    fireEvent.keyDown(answerInput(), { key: 'Enter' })
    fireEvent.click(screen.getByRole('button', { name: /session\.next/ }))

    expect(screen.getAllByText('飲む').length).toBeGreaterThan(0)
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })

    expect(store.undoRating).toHaveBeenCalled()
    expect(answerInput().value).toBe('taberu')
    expect(screen.getByText('session.resultCorrect')).toBeTruthy()
    expect(document.activeElement).toBe(answerInput())
  })

  it('для карточки без эталона не показывает поле и работает как обычное чтение', () => {
    const noReading = makeCard({
      id: 'kana-1',
      deckId: 'deck-1',
      template: 'kana',
      front: 'あ',
      reading: '',
      meaning: '',
    })
    setup({ cards: [noReading] })

    expect(screen.queryByPlaceholderText('session.answerPlaceholder')).toBeNull()
    fireEvent.click(document.querySelector('.flashcard') as Element)
    expect(document.querySelector('.flashcard')?.className).toContain('flipped')
  })
})

describe('Session: фразы', () => {
  it('показывает фразу многострочно и контекст на обороте', () => {
    const phrase = makeCard({
      id: 'phrase-1',
      deckId: 'deck-1',
      template: 'phrase',
      front: 'お疲れ様です',
      reading: 'otsukaresama desu',
      meaning: 'Спасибо за работу',
      literal: 'Вы, должно быть, устали',
      situation: 'Когда коллега уходит',
      expectedResponse: 'こちらこそ',
      politeness: 'polite',
    })
    setup({ cards: [phrase], readingInput: false })

    expect(document.querySelector('.phrase-front')?.textContent).toBe(
      'お疲れ様です',
    )
    fireEvent.click(document.querySelector('.flashcard') as Element)
    expect(document.querySelector('.flashcard')?.className).toContain('flipped')
    expect(screen.getByText('Спасибо за работу')).toBeTruthy()
    expect(screen.getByText('Когда коллега уходит')).toBeTruthy()
    expect(screen.getByText('phraseForm.politenessPolite')).toBeTruthy()
    expect(screen.queryByText('phraseForm.literal')).toBeNull()
    expect(screen.queryByText('phraseForm.expectedResponse')).toBeNull()
    expect(screen.queryByText('Вы, должно быть, устали')).toBeNull()
    expect(screen.queryByText('こちらこそ')).toBeNull()
    const meta = document.querySelector('.phrase-answer-meta')
    expect(meta?.textContent).toContain('phraseForm.politenessPolite')
    expect(meta?.textContent).toContain('Когда коллега уходит')
  })
})

describe('Session: фуригана', () => {
  it('показывает чтение в отдельном контейнере сразу в режиме «всегда»', () => {
    setup({ furigana: 'always' })

    const strip = document.querySelector('.face-furigana')
    expect(strip?.textContent).toBe('たべる')
    expect(document.querySelector('.face-front')?.textContent).toContain('食べる')
    expect(screen.queryByRole('button', { name: 'furigana.toggle' })).toBeNull()
  })

  it('включает и скрывает фуригану по кнопке', () => {
    setup({ furigana: 'button' })

    const toggle = screen.getByRole('button', { name: 'furigana.toggle' })
    const strip = document.querySelector('.face-furigana')
    expect(strip?.textContent).toBe('')
    fireEvent.click(toggle)
    expect(strip?.textContent).toBe('たべる')
    expect(document.querySelector('.flashcard')?.className).not.toContain('flipped')
    fireEvent.click(toggle)
    expect(strip?.textContent).toBe('')
  })

  it('в режиме письма переносит кнопку и чтение на оборот карточки', () => {
    setup({ mode: 'writing', furigana: 'button' })

    expect(document.querySelector('.face-front .furigana-toggle')).toBeNull()
    expect(document.querySelector('.face-back .furigana-toggle')).toBeTruthy()
    expect(document.querySelector('.face-back .face-furigana')?.textContent).toBe('')

    fireEvent.click(document.querySelector('.face-back .furigana-toggle') as Element)
    expect(
      document.querySelector('.face-back .face-furigana')?.textContent,
    ).toBe('たべる')
    expect(document.querySelector('.flashcard')?.className).not.toContain('flipped')
  })

  it('в режиме «только неизученные» скрывает чтение изученного слова', () => {
    setup({
      furigana: 'always',
      furiganaUnknownOnly: true,
      cards: [wordCard('word-1'), knownKanjiCard('食')],
      items: [{ cardId: 'word-1', isNew: false }],
    })

    expect(document.querySelector('.face-furigana')?.textContent).toBe('')
  })

  it('в режиме «только неизученные» оставляет чтение смешанного слова', () => {
    setup({
      furigana: 'always',
      furiganaUnknownOnly: true,
      cards: [
        wordCard('word-mixed', {
          front: '食べ物',
          kanaForm: 'たべもの',
          reading: 'tabemono',
          meaning: 'еда',
        }),
        knownKanjiCard('食'),
      ],
      items: [{ cardId: 'word-mixed', isNew: false }],
    })

    expect(document.querySelector('.face-furigana')?.textContent).toBe('たべもの')
  })

  it('после изучения кандзи чтение исчезает без ручного сброса', () => {
    const view = setup({
      furigana: 'always',
      furiganaUnknownOnly: true,
      cards: [wordCard('word-1')],
      items: [{ cardId: 'word-1', isNew: false }],
    })
    expect(document.querySelector('.face-furigana')?.textContent).toBe('たべる')

    store.data = {
      ...store.data,
      cards: [...store.data.cards, knownKanjiCard('食')],
    }
    view.rerender(
      <Session
        deckId="deck-1"
        items={[{ cardId: 'word-1', isNew: false }]}
        mode="reading"
        onClose={() => {}}
      />,
    )

    expect(document.querySelector('.face-furigana')?.textContent).toBe('')
  })
})
