// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TextReader } from './TextReader'
import { createTextDocument } from '../lib/texts'
import { makeCard, makeData, makeDeck, makeSettings } from '../test/factories'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown,
    update: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: { intl: 'en-US' },
  }),
}))

vi.mock('./FitText', () => ({
  FitText: () => null,
}))

afterEach(cleanup)

describe('TextReader', () => {
  it('переключает режим карточек и показывает перевод по нажатию', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест' })
    const card = makeCard({
      id: 'card-1',
      deckId: 'deck-1',
      front: 'はい',
      meaning: 'да',
    })
    store.data = makeData({
      decks: [deck],
      cards: [card],
      texts: [createTextDocument('Текст', 'はい、はい', 1)],
    })
    const text = (store.data as ReturnType<typeof makeData>).texts[0]

    render(<TextReader text={text} onBack={() => {}} />)

    expect(screen.getByText('はい、はい')).toBeTruthy()
    fireEvent.click(screen.getByText('texts.cardsMode'))

    const marks = document.querySelectorAll('.text-mark')
    expect(marks).toHaveLength(2)
    fireEvent.click(marks[0])

    expect(screen.getByText('да')).toBeTruthy()
    expect(screen.getByText('Тест')).toBeTruthy()
  })

  it('показывает переводы предложений и сохраняет изменение', () => {
    const text = createTextDocument('Текст', 'はい。いいえ。', 1, [], [
      { start: 0, end: 3, text: 'Да.' },
    ])
    store.data = makeData({ texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.translationMode'))

    expect(screen.getByDisplayValue('Да.')).toBeTruthy()
    expect(screen.getByText('いいえ。')).toBeTruthy()

    fireEvent.click(screen.getAllByText('texts.studySentence')[0])
    const field = screen.getByLabelText('texts.translationLabel') as HTMLTextAreaElement
    expect(field.value).toBe('Да.')

    fireEvent.change(field, { target: { value: 'Ага.' } })
    fireEvent.click(screen.getByText('common.save'))

    const next = store.update.mock.calls
      .map(([fn]) => fn(store.data))
      .find(
        (data: ReturnType<typeof makeData>) =>
          data.texts[0].translations[0]?.text === 'Ага.',
      )
    expect(next).toBeTruthy()
  })

  it('показывает прогресс и открывает первое непереведённое предложение', () => {
    const text = createTextDocument('Текст', 'はい。いいえ。', 1, [], [
      { start: 0, end: 3, text: 'Да.' },
    ])
    store.data = makeData({ texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.translationMode'))

    expect(screen.getByText('texts.translationProgress')).toBeTruthy()
    expect(
      document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow'),
    ).toBe('50')

    fireEvent.click(screen.getByText('texts.continueTranslation'))
    const second = document.querySelector(
      '[data-translation-index="1"]',
    ) as HTMLTextAreaElement
    expect(document.activeElement).toBe(second)
  })

  it('сохраняет перевод и переходит к следующему непереведённому', () => {
    const text = createTextDocument('Текст', 'はい。いいえ。', 1)
    store.data = makeData({ texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.translationMode'))
    fireEvent.click(screen.getAllByText('texts.studySentence')[0])

    const field = screen.getByLabelText('texts.translationLabel')
    fireEvent.change(field, { target: { value: 'Да.' } })
    fireEvent.click(screen.getByText('texts.saveAndNext'))

    expect(document.querySelector('.translation-form-jp')?.textContent).toBe(
      'いいえ。',
    )
    const saved = store.update.mock.calls
      .map(([fn]) => fn(store.data))
      .find(
        (data: ReturnType<typeof makeData>) =>
          data.texts[0].translations[0]?.text === 'Да.',
      )
    expect(saved).toBeTruthy()
  })

  it('скрывает подчёркивания по настройке и переключает её', () => {
    const text = createTextDocument('Текст', 'はい。', 1)
    store.data = makeData({
      texts: [text],
      settings: makeSettings({ textUnderlines: false }),
    })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))

    expect(document.querySelector('.text-reader')?.classList.contains('hide-marks')).toBe(
      true,
    )

    fireEvent.click(screen.getByLabelText('texts.underlines'))
    const updated = store.update.mock.calls
      .map(([fn]) => fn(store.data))
      .find((data: ReturnType<typeof makeData>) => data.settings.textUnderlines)

    expect(updated).toBeTruthy()
  })

  it('находит глагол в изменённой форме', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', kind: 'kana' })
    const card = makeCard({
      id: 'go',
      deckId: 'deck-1',
      front: '行く',
      meaning: 'идти',
    })
    const text = createTextDocument('Текст', '行きました。', 1)
    store.data = makeData({ decks: [deck], cards: [card], texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))

    const mark = document.querySelector('.text-mark') as HTMLElement
    expect(mark?.textContent).toBe('行きました')

    fireEvent.click(mark)
    expect(screen.getByText('идти')).toBeTruthy()

    fireEvent.click(screen.getByText('texts.createCard'))
    fireEvent.click(screen.getByText('texts.createCardContinue'))
    const front = screen.getByLabelText('cardForm.front') as HTMLInputElement
    expect(front.value).toBe('行く')
  })

  it('не показывает служебный обломок как отдельный глагол', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', kind: 'kana' })
    const suru = makeCard({
      id: 'suru',
      deckId: 'deck-1',
      front: 'する',
      meaning: 'делать',
    })
    const text = createTextDocument('Текст', '行きました。', 1)
    store.data = makeData({ decks: [deck], cards: [suru], texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))

    const word = [...document.querySelectorAll('.text-word')].find(
      (element) => element.textContent === 'した',
    ) as HTMLElement
    expect(word).toBeTruthy()

    fireEvent.click(word)
    expect(screen.queryByText('делать')).toBeNull()
    expect(screen.getByText('texts.noCardForWord')).toBeTruthy()
  })

  it('открывает панель любого слова и создаёт из неё карточку', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', kind: 'kana' })
    const card = makeCard({
      id: 'card-1',
      deckId: 'deck-1',
      front: 'はい',
      meaning: 'да',
    })
    const text = createTextDocument('Текст', 'はい。いいえ。', 1)
    store.data = makeData({ decks: [deck], cards: [card], texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))

    const word = [...document.querySelectorAll('.text-word')].find(
      (element) => element.textContent === 'いいえ',
    ) as HTMLElement
    expect(word).toBeTruthy()

    fireEvent.click(word, { clientX: 100, clientY: 100 })
    expect(screen.getByText('texts.noCardForWord')).toBeTruthy()

    fireEvent.click(screen.getByText('texts.createCard'))
    expect(screen.getByText('texts.createCardTitle')).toBeTruthy()
    fireEvent.click(screen.getByText('texts.createCardContinue'))

    const front = screen.getByLabelText('cardForm.front') as HTMLInputElement
    const note = screen.getByLabelText('cardForm.note') as HTMLTextAreaElement
    expect(front.value).toBe('いいえ')
    expect(note.value).toBe('いいえ。')
  })
})
