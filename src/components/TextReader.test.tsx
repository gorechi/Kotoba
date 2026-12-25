// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TextReader } from './TextReader'
import { createTextDocument } from '../lib/texts'
import { tokenizeText } from '../lib/analysis/text-tokens'
import { makeCard, makeData, makeDeck, makeSettings, makeSrs } from '../test/factories'
import type { Card } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown,
    update: vi.fn(),
    trackWork: vi.fn(),
  },
}))

const { writeClipboardText } = vi.hoisted(() => ({
  writeClipboardText: vi.fn(async () => true),
}))

vi.mock('../lib/clipboard', () => ({ writeClipboardText }))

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

vi.mock('../lib/analysis', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/analysis')>()
  return {
    ...actual,
    detectTemplateCheck: vi.fn(async () => ({ status: 'ok', exact: false })),
  }
})

afterEach(() => {
  cleanup()
  writeClipboardText.mockClear()
})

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
    expect(marks[0].classList.contains('is-alt')).toBe(false)
    expect(marks[1].classList.contains('is-alt')).toBe(true)
    fireEvent.click(marks[0])

    expect(screen.getByText('да')).toBeTruthy()
    expect(screen.getByText('Тест')).toBeTruthy()
  })

  it('чередует насыщенность подчёркиваний соседних карточек', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест' })
    const card = makeCard({
      id: 'card-1',
      deckId: 'deck-1',
      front: 'はい',
      meaning: 'да',
    })
    const text = createTextDocument('Текст', 'はい、はい、はい', 1)
    store.data = makeData({
      decks: [deck],
      cards: [card],
      texts: [text],
    })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))

    const marks = [...document.querySelectorAll('.text-mark')]
    expect(marks).toHaveLength(3)
    expect(marks.map((mark) => mark.classList.contains('is-alt'))).toEqual([
      false,
      true,
      false,
    ])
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

    const field = document.querySelector(
      '[data-translation-index="0"]',
    ) as HTMLTextAreaElement
    expect(field.value).toBe('Да.')

    fireEvent.change(field, { target: { value: 'Ага.' } })
    fireEvent.keyDown(field, { key: 'Enter' })

    const next = store.update.mock.calls
      .map(([fn]) => fn(store.data))
      .find(
        (data: ReturnType<typeof makeData>) =>
          data.texts[0].translations[0]?.text === 'Ага.',
      )
    expect(next).toBeTruthy()
  })

  it('показывает прогресс и открывает просмотр перевода', () => {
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

    fireEvent.click(screen.getByText('texts.previewTranslation'))
    expect(screen.getByText('texts.previewTranslationTitle')).toBeTruthy()
    expect(screen.getByText('Да. …')).toBeTruthy()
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

  it('не показывает глаз в режиме текста, если пометок нет', () => {
    const text = createTextDocument('Текст', 'はい。', 1)
    store.data = makeData({ texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)

    expect(screen.queryByLabelText('texts.glossMarks')).toBeNull()
  })

  it('не предлагает создать пометку при выключенном глазе', () => {
    const text = createTextDocument('Текст', 'はい。', 1)
    store.data = makeData({
      texts: [text],
      settings: makeSettings({ textGlossMarks: false }),
    })

    render(<TextReader text={text} onBack={() => {}} />)

    const article = document.querySelector('.text-reader') as HTMLElement
    const node = article.firstChild as Text
    const range = document.createRange()
    range.setStart(node, 0)
    range.setEnd(node, 2)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    fireEvent.contextMenu(article, { clientX: 20, clientY: 20 })

    expect(screen.queryByText('texts.glossAction')).toBeNull()
    expect(screen.getByText('texts.createCard')).toBeTruthy()
  })

  it('создаёт пометку из выделения в режиме текста', () => {
    const text = createTextDocument('Текст', 'はい。', 1)
    store.data = makeData({ texts: [text] })
    store.update.mockClear()

    render(<TextReader text={text} onBack={() => {}} />)

    const article = document.querySelector('.text-reader') as HTMLElement
    const node = article.firstChild as Text
    const range = document.createRange()
    range.setStart(node, 0)
    range.setEnd(node, 2)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    fireEvent.contextMenu(article, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.glossAction'))

    const input = screen.getByLabelText('texts.glossLabel') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'да' } })
    fireEvent.click(screen.getByText('common.save'))

    const updated = store.update.mock.calls
      .map(([fn]) => fn(store.data))
      .find(
        (data: ReturnType<typeof makeData>) =>
          data.settings.textGlossMarks && data.texts[0].glosses.length > 0,
      )

    expect(updated).toBeTruthy()
    expect(updated.texts[0].glosses).toEqual([{ term: 'はい', gloss: 'да' }])
  })

  it('скрывает пометки по настройке и переключает её', () => {
    const base = createTextDocument('Текст', 'リョウとリョ。', 1)
    const text = {
      ...base,
      glosses: [{ term: 'リョ', gloss: 'Рё' }],
    }
    store.data = makeData({
      texts: [text],
      settings: makeSettings({ textGlossMarks: false }),
    })
    store.update.mockClear()

    render(<TextReader text={text} onBack={() => {}} />)

    expect(document.querySelectorAll('.text-gloss')).toHaveLength(0)

    fireEvent.click(screen.getByLabelText('texts.glossMarks'))
    const updated = store.update.mock.calls
      .map(([fn]) => fn(store.data))
      .find((data: ReturnType<typeof makeData>) => data.settings.textGlossMarks)

    expect(updated).toBeTruthy()

    fireEvent.click(screen.getByText('texts.translationMode'))
    expect(document.querySelectorAll('.text-gloss')).toHaveLength(0)
    expect(screen.getByLabelText('texts.glossMarks')).toBeTruthy()
  })

  it('не предлагает создать пометку в переводе при выключенном глазе', () => {
    const text = createTextDocument('Текст', 'はい。', 1)
    store.data = makeData({
      texts: [text],
      settings: makeSettings({ textGlossMarks: false }),
    })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.translationMode'))

    const row = document.querySelector('.translation-workspace-text') as HTMLElement
    const node = row.firstChild as Text
    const range = document.createRange()
    range.setStart(node, 0)
    range.setEnd(node, 2)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    fireEvent.contextMenu(row, { clientX: 20, clientY: 20 })

    expect(screen.queryByText('texts.glossAction')).toBeNull()
  })

  it('создаёт пометку в переводе при включённых пометках', () => {
    const text = createTextDocument('Текст', 'はい。', 1)
    store.data = makeData({ texts: [text] })
    store.update.mockClear()

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.translationMode'))

    const row = document.querySelector('.translation-workspace-text') as HTMLElement
    const node = row.firstChild as Text
    const range = document.createRange()
    range.setStart(node, 0)
    range.setEnd(node, 2)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    fireEvent.contextMenu(row, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.glossAction'))

    const input = screen.getByLabelText('texts.glossLabel') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'да' } })
    fireEvent.click(screen.getByText('common.save'))

    const updated = store.update.mock.calls
      .map(([fn]) => fn(store.data))
      .find((data: ReturnType<typeof makeData>) => data.texts[0].glosses.length > 0)

    expect(updated).toBeTruthy()
    expect(updated.texts[0].glosses).toEqual([{ term: 'はい', gloss: 'да' }])
  })

  it('удаляет пометку из меню по правому клику в режиме текста', () => {
    const base = createTextDocument('Текст', 'はい。', 1)
    const text = {
      ...base,
      glosses: [{ term: 'はい', gloss: 'да' }],
    }
    store.data = makeData({ texts: [text] })
    store.update.mockClear()

    render(<TextReader text={text} onBack={() => {}} />)

    const gloss = document.querySelector('.text-gloss') as HTMLElement
    fireEvent.contextMenu(gloss, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.glossRemove'))

    const updated = store.update.mock.calls
      .map(([fn]) => fn(store.data))
      .find((data: ReturnType<typeof makeData>) => data.texts[0].glosses.length === 0)

    expect(updated).toBeTruthy()
  })

  it('показывает ссылку на источник текста', () => {
    const text = createTextDocument('Текст', 'はい。', 1, [], [], {
      source: 'https://example.com',
    })
    store.data = makeData({ texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)

    const link = screen.getByRole('link', { name: 'texts.source' })
    expect(link.getAttribute('href')).toBe('https://example.com')
  })

  it('подсвечивает пометки в тексте и в режиме перевода', () => {
    const base = createTextDocument('Текст', 'リョウとリョ。', 1)
    const text = {
      ...base,
      glosses: [{ term: 'リョ', gloss: 'Рё' }],
    }
    store.data = makeData({ texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)

    expect(document.querySelectorAll('.text-gloss')).toHaveLength(2)

    fireEvent.click(screen.getByText('texts.translationMode'))
    const glosses = [...document.querySelectorAll('.text-gloss')]
    expect(glosses).toHaveLength(2)
    expect(glosses[0].getAttribute('title')).toBe('Рё')
  })

  it('подсвечивает все формы пометки по лемме и удаляет их одной', async () => {
    const body = '食べた。食べます。'
    await tokenizeText(body)
    const base = createTextDocument('Текст', body, 1)
    const text = {
      ...base,
      glosses: [
        {
          term: '食べた',
          gloss: 'есть',
          lemma: '食べる',
          pos: '動詞',
        },
      ],
    }
    store.data = makeData({ texts: [text] })
    store.update.mockClear()

    render(<TextReader text={text} onBack={() => {}} />)

    expect(
      [...document.querySelectorAll('.text-gloss')].map(
        (element) => element.textContent,
      ),
    ).toEqual(['食べた', '食べます'])

    fireEvent.click(screen.getByText('texts.translationMode'))
    const inTranslation = [...document.querySelectorAll('.text-gloss')]
    expect(inTranslation.map((element) => element.textContent)).toEqual([
      '食べた',
      '食べます',
    ])

    fireEvent.contextMenu(inTranslation[1], { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.glossRemove'))

    const updated = store.update.mock.calls
      .map(([fn]) => fn(store.data))
      .find((data: ReturnType<typeof makeData>) => data.texts[0].glosses.length === 0)
    expect(updated).toBeTruthy()
  })

  it('показывает копирование и создание карточки в меню по правому клику', async () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест' })
    const text = createTextDocument('Текст', 'はい', 1)
    store.data = makeData({ texts: [text], decks: [deck] })

    render(<TextReader text={text} onBack={() => {}} />)

    const article = document.querySelector('.text-reader') as HTMLElement
    const selectText = () => {
      const range = document.createRange()
      range.selectNodeContents(article)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
    }

    selectText()
    fireEvent.contextMenu(article, { clientX: 20, clientY: 20 })

    expect(document.querySelector('.text-selection-action')).toBeNull()
    const menu = document.querySelector('.context-menu')
    expect(menu).toBeTruthy()
    expect(menu?.querySelector('.context-menu-separator')).toBeTruthy()
    expect(menu?.querySelector('kbd')?.textContent).toBe('Ctrl+C')
    expect(screen.getByText('contextMenu.copy')).toBeTruthy()
    expect(screen.getByText('texts.createCard')).toBeTruthy()

    fireEvent.click(screen.getByText('contextMenu.copy'))
    await vi.waitFor(() => {
      expect(writeClipboardText).toHaveBeenCalledWith('はい')
    })
    await vi.waitFor(() => {
      expect(document.querySelector('.context-menu')).toBeNull()
    })

    selectText()
    fireEvent.contextMenu(article, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.createCard'))
    expect(screen.getByText('texts.createCardDeck')).toBeTruthy()
  })

  it('для одного кандзи выбирает шаблон кандзи и колоду кандзи по умолчанию', () => {
    const kanaDeck = makeDeck({ id: 'kana', name: 'Кана', defaultTemplate: 'kana' })
    const kanjiDeck = makeDeck({ id: 'kanji', name: 'Иероглифы', defaultTemplate: 'kanji' })
    const text = createTextDocument('Текст', '猫。', 1)
    store.data = makeData({ texts: [text], decks: [kanaDeck, kanjiDeck] })

    render(<TextReader text={text} onBack={() => {}} />)

    const article = document.querySelector('.text-reader') as HTMLElement
    const node = article.firstChild as Text
    const range = document.createRange()
    range.setStart(node, 0)
    range.setEnd(node, 1)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    fireEvent.contextMenu(article, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.createCard'))

    const deckTrigger = screen.getByLabelText('texts.createCardDeck')
    expect(deckTrigger.textContent).toContain('cardForm.deckPlaceholder')
    expect(
      (screen.getByText('texts.createCardContinue') as HTMLButtonElement).disabled,
    ).toBe(true)
    fireEvent.click(deckTrigger)

    expect(screen.getByText('texts.deckGroupKanji')).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Иероглифы' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: 'Кана' })).toBeNull()

    fireEvent.click(screen.getByRole('option', { name: 'Иероглифы' }))
    expect(deckTrigger.textContent).toContain('Иероглифы')
    fireEvent.click(screen.getByText('texts.createCardContinue'))

    expect(
      screen.getByLabelText('cardForm.template').textContent,
    ).toContain('kanji')
  })

  it('создаёт карточку-фразу из выделенного текста', async () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Фразы', defaultTemplate: 'phrase' })
    const text = createTextDocument('Текст', 'お疲れ様です。', 1)
    store.data = makeData({ texts: [text], decks: [deck] })

    render(<TextReader text={text} onBack={() => {}} />)

    const article = document.querySelector('.text-reader') as HTMLElement
    const range = document.createRange()
    range.selectNodeContents(article)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    fireEvent.contextMenu(article, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.createPhrase'))

    const deckTrigger = screen.getByLabelText('texts.createCardDeck')
    fireEvent.click(deckTrigger)
    fireEvent.click(screen.getByRole('option', { name: 'Фразы' }))
    fireEvent.click(screen.getByText('texts.createCardContinue'))

    fireEvent.change(screen.getByLabelText('phraseForm.natural'), {
      target: { value: 'Спасибо за работу' },
    })
    fireEvent.click(screen.getByText('cardForm.add'))

    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: Card[]
    }
    const created = update(store.data).cards.find(
      (card) => card.template === 'phrase',
    )
    expect(created).toMatchObject({
      template: 'phrase',
      front: 'お疲れ様です。',
      meaning: 'Спасибо за работу',
      note: '',
    })
    expect(created).not.toHaveProperty('origin')
  })

  it('открывает существующую карточку-фразу вместо создания дубля', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Фразы', defaultTemplate: 'phrase' })
    const existing = makeCard({
      id: 'phrase-existing',
      deckId: 'deck-1',
      template: 'phrase',
      front: 'お疲れ様です',
      meaning: 'Спасибо за работу',
    })
    const text = createTextDocument('Текст', 'お疲れ様です。', 1)
    store.data = makeData({ texts: [text], decks: [deck], cards: [existing] })

    render(<TextReader text={text} onBack={() => {}} />)

    const article = document.querySelector('.text-reader') as HTMLElement
    const range = document.createRange()
    range.selectNodeContents(article)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    fireEvent.contextMenu(article, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.createPhrase'))

    expect(screen.getByText('browser.previewTitle')).toBeTruthy()
    expect(screen.queryByText('texts.createCardDeck')).toBeNull()
  })

  it('подставляет перевод предложения в новую карточку-фразу', async () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Фразы', defaultTemplate: 'phrase' })
    const text = createTextDocument('Текст', 'お疲れ様です。', 1, [], [
      { start: 0, end: 7, text: 'Спасибо за работу.' },
    ])
    store.data = makeData({ texts: [text], decks: [deck] })

    render(<TextReader text={text} onBack={() => {}} />)

    const article = document.querySelector('.text-reader') as HTMLElement
    const range = document.createRange()
    range.selectNodeContents(article)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    fireEvent.contextMenu(article, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.createPhrase'))

    fireEvent.click(screen.getByLabelText('texts.createCardDeck'))
    fireEvent.click(screen.getByRole('option', { name: 'Фразы' }))
    fireEvent.click(screen.getByText('texts.createCardContinue'))

    expect(screen.getByLabelText('phraseForm.natural')).toHaveProperty(
      'value',
      'Спасибо за работу.',
    )
  })

  it('не предлагает карточку для смеси кандзи и каны', () => {
    const text = createTextDocument('Текст', '行く。', 1)
    store.data = makeData({ texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)

    const article = document.querySelector('.text-reader') as HTMLElement
    const node = article.firstChild as Text
    const range = document.createRange()
    range.setStart(node, 0)
    range.setEnd(node, 2)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    fireEvent.contextMenu(article, { clientX: 20, clientY: 20 })

    expect(screen.queryByText('texts.createCard')).toBeNull()
  })

  it('находит глагол в изменённой форме', async () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', defaultTemplate: 'word' })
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

    await waitFor(() => {
      expect(document.querySelector('.text-mark')?.textContent).toBe('行きました')
    })
    const mark = document.querySelector('.text-mark') as HTMLElement
    fireEvent.click(mark)
    expect(screen.getByText('идти')).toBeTruthy()
    expect(screen.queryByText('texts.createCard')).toBeNull()
  })

  it('находит словоформу по словарной лемме', async () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', defaultTemplate: 'word' })
    const card = makeCard({
      id: 'eat',
      deckId: 'deck-1',
      front: '食べる',
      meaning: 'есть',
    })
    const text = createTextDocument('Текст', '食べちゃった。', 1)
    store.data = makeData({ decks: [deck], cards: [card], texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))

    await waitFor(
      () => {
        expect(document.querySelector('.text-mark')?.textContent).toBe(
          '食べちゃった',
        )
      },
      { timeout: 5000 },
    )
    fireEvent.click(document.querySelector('.text-mark') as HTMLElement)
    expect(screen.getByText('есть')).toBeTruthy()
  })

  it('склеивает 行きました в одну словоформу и не находит в ней する', async () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', defaultTemplate: 'word' })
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

    await waitFor(() => {
      expect(
        [...document.querySelectorAll('.text-word')].some(
          (element) => element.textContent === '行きました',
        ),
      ).toBe(true)
    })
    const words = [...document.querySelectorAll('.text-word')].map(
      (element) => element.textContent,
    )
    expect(words).toEqual(['行きました'])

    const word = document.querySelector('.text-word') as HTMLElement
    fireEvent.click(word)
    expect(screen.queryByText('делать')).toBeNull()
    expect(screen.getByText('texts.noCardForWord')).toBeTruthy()
  })

  it('склеивает спрягаемую форму в одно кликабельное слово', async () => {
    const text = createTextDocument('Текст', '今日は食べた。', 1)
    store.data = makeData({ texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))

    await waitFor(() => {
      expect(
        [...document.querySelectorAll('.text-word')].map(
          (element) => element.textContent,
        ),
      ).toEqual(['今日', '食べた'])
    })

    const word = [...document.querySelectorAll('.text-word')].find(
      (element) => element.textContent === '食べた',
    ) as HTMLElement
    fireEvent.click(word, { clientX: 100, clientY: 100 })
    expect(document.querySelector('.text-popover-word strong')?.textContent).toBe(
      '食べた',
    )
  })

  it('позволяет перейти по словам стрелками и открыть слово с клавиатуры', async () => {
    const text = createTextDocument('Текст', '今日は食べた。', 1)
    store.data = makeData({ texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))

    await waitFor(() => {
      expect(document.querySelectorAll('.text-word')).toHaveLength(2)
    })
    const [first, second] = [
      ...document.querySelectorAll<HTMLElement>('.text-word'),
    ]
    expect(first.tabIndex).toBe(0)
    expect(second.tabIndex).toBe(-1)

    first.focus()
    fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(second)
    expect(second.tabIndex).toBe(0)

    fireEvent.keyDown(second, { key: 'Enter' })
    expect(document.querySelector('.text-popover-word strong')?.textContent).toBe(
      '食べた',
    )
  })

  it('открывает панель любого слова и создаёт из неё карточку', async () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', defaultTemplate: 'word' })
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
    expect(await screen.findByText('texts.createCardTitle')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('texts.createCardDeck'))
    fireEvent.click(screen.getByRole('option', { name: 'Тест' }))
    fireEvent.click(screen.getByText('texts.createCardContinue'))

    const front = screen.getByLabelText('cardForm.front') as HTMLInputElement
    const note = screen.getByLabelText('cardForm.note') as HTMLTextAreaElement
    expect(front.value).toBe('いいえ')
    expect(note.value).toBe('')
  })

  it('предлагает карточку глагола от базовой формы при смешанном написании', async () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', defaultTemplate: 'word' })
    const text = createTextDocument('Текст', '食べる。', 1)
    store.data = makeData({ decks: [deck], texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))

    const word = [...document.querySelectorAll('.text-word')].find(
      (element) => element.textContent === '食べる',
    ) as HTMLElement
    expect(word).toBeTruthy()

    fireEvent.click(word, { clientX: 100, clientY: 100 })
    expect(screen.getByText('texts.noCardForWord')).toBeTruthy()
    fireEvent.click(screen.getByText('texts.createCard'))
    expect(await screen.findByText('texts.createCardTitle')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('texts.createCardDeck'))
    fireEvent.click(screen.getByRole('option', { name: 'Тест' }))
    fireEvent.click(screen.getByText('texts.createCardContinue'))

    expect(screen.getByLabelText('cardForm.template').textContent).toContain('verb')
  })

  it('создаёт карточку глагола из слова в читалке от базовой формы', async () => {
    const verbDeck = makeDeck({ id: 'verbs', name: 'Глаголы', defaultTemplate: 'verb' })
    const wordDeck = makeDeck({ id: 'words', name: 'Слова', defaultTemplate: 'word' })
    const kanjiDeck = makeDeck({ id: 'kanji', name: 'Кандзи', defaultTemplate: 'kanji' })
    const text = createTextDocument('Текст', '今日は食べた。', 1)
    store.data = makeData({
      texts: [text],
      decks: [verbDeck, wordDeck, kanjiDeck],
      cards: [],
    })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))

    await waitFor(() => {
      expect(
        [...document.querySelectorAll('.text-word')].some(
          (element) => element.textContent === '食べた',
        ),
      ).toBe(true)
    })
    const word = [...document.querySelectorAll('.text-word')].find(
      (element) => element.textContent === '食べた',
    ) as HTMLElement
    fireEvent.click(word, { clientX: 100, clientY: 100 })
    fireEvent.click(screen.getByText('texts.createCard'))

    const deckTrigger = (await screen.findByLabelText(
      'texts.createCardDeck',
    )) as HTMLElement
    expect(deckTrigger.textContent).toContain('cardForm.deckPlaceholder')
    expect(
      (screen.getByText('texts.createCardContinue') as HTMLButtonElement).disabled,
    ).toBe(true)
    fireEvent.click(deckTrigger)
    expect(screen.getByText('texts.deckGroupVerb')).toBeTruthy()
    expect(screen.getByText('texts.deckGroupOther')).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Глаголы' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Слова' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: 'Кандзи' })).toBeNull()

    fireEvent.click(screen.getByRole('option', { name: 'Глаголы' }))
    fireEvent.click(screen.getByText('texts.createCardContinue'))

    expect(screen.getByLabelText('cardForm.template').textContent).toContain('verb')
    expect(screen.getByLabelText('cardForm.front')).toHaveProperty('value', 'たべる')
    expect(screen.getByLabelText('cardForm.kanjiForm')).toHaveProperty('value', '食べる')
    expect(screen.getByLabelText('cardForm.reading')).toHaveProperty('value', 'taberu')
    expect(screen.getByLabelText('cardForm.note')).toHaveProperty('value', '')
  })

  it('не предлагает создать вторую карточку, если карточки уже есть', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', defaultTemplate: 'word' })
    const card = makeCard({
      id: 'card-1',
      deckId: 'deck-1',
      front: 'はい',
      meaning: 'да',
    })
    const text = createTextDocument('Текст', 'はい。', 1)
    store.data = makeData({ decks: [deck], cards: [card], texts: [text] })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))

    const mark = document.querySelector('.text-mark') as HTMLElement
    fireEvent.click(mark)

    expect(screen.getByText('да')).toBeTruthy()
    expect(screen.queryByText('texts.createCard')).toBeNull()
  })

  it('показывает фуригану в тексте в режиме «всегда»', async () => {
    const text = createTextDocument('Текст', '食べた。', 1)
    store.data = makeData({
      texts: [text],
      settings: makeSettings({ furigana: 'always' }),
    })

    render(<TextReader text={text} onBack={() => {}} />)

    await waitFor(() => {
      expect(document.querySelector('.furigana')).toBeTruthy()
    })
    expect(document.querySelector('.furigana')?.textContent).toBe('食')
    expect(document.querySelector('.furigana')?.getAttribute('data-furigana')).toBe(
      'た',
    )
    expect(document.querySelector('.text-reader')?.textContent).toBe('食べた。')
  })

  it('включает фуригану в тексте по кнопке', async () => {
    const text = createTextDocument('Текст', '食べた。', 1)
    store.data = makeData({
      texts: [text],
      settings: makeSettings({ furigana: 'button' }),
    })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.cardsMode'))
    await waitFor(() => {
      expect(document.querySelector('.text-word')).toBeTruthy()
    })
    expect(document.querySelector('.furigana.is-hidden')).toBeTruthy()
    expect(document.querySelector('.furigana:not(.is-hidden)')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'furigana.toggle' }))
    expect(
      document
        .querySelector('.furigana:not(.is-hidden)')
        ?.getAttribute('data-furigana'),
    ).toBe('た')
  })

  it('показывает фуригану в режиме перевода', async () => {
    const text = createTextDocument('Текст', '食べた。', 1)
    store.data = makeData({
      texts: [text],
      settings: makeSettings({ furigana: 'always' }),
    })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.translationMode'))

    await waitFor(() => {
      expect(document.querySelector('.translation-workspace-text .furigana')).toBeTruthy()
    })
    expect(
      document
        .querySelector('.translation-workspace-text .furigana')
        ?.getAttribute('data-furigana'),
    ).toBe('た')
    expect(document.querySelector('.translation-workspace-text')?.textContent).toBe(
      '食べた。',
    )
  })

  it('в режиме «только неизученные» скрывает фуригану изученного кандзи в читалке', async () => {
    const text = createTextDocument('Текст', '食べた。', 1)
    store.data = makeData({
      texts: [text],
      cards: [
        makeCard({
          id: 'kanji-food',
          deckId: 'deck-1',
          template: 'kanji',
          front: '食',
          srs: makeSrs({
            introduced: true,
            due: Date.now() + 86_400_000,
            interval: 10,
            lastRating: 'easy',
          }),
        }),
      ],
      settings: makeSettings({ furigana: 'always', furiganaUnknownOnly: true }),
    })

    render(<TextReader text={text} onBack={() => {}} />)
    await waitFor(() => {
      expect(document.querySelector('.furigana')).toBeTruthy()
    })
    expect(document.querySelector('.furigana.is-hidden')?.textContent).toBe('食')
    expect(document.querySelector('.furigana:not(.is-hidden)')).toBeNull()
    expect(document.querySelector('.text-reader')?.textContent).toBe('食べた。')

    fireEvent.click(screen.getByText('texts.cardsMode'))
    await waitFor(() => {
      expect(document.querySelector('.text-word .furigana')).toBeTruthy()
    })
    expect(document.querySelector('.text-word .furigana.is-hidden')).toBeTruthy()
    expect(document.querySelector('.text-word .furigana:not(.is-hidden)')).toBeNull()
  })

  it('в режиме «только неизученные» скрывает фуригану изученного кандзи в переводе', async () => {
    const text = createTextDocument('Текст', '食べた。', 1)
    store.data = makeData({
      texts: [text],
      cards: [
        makeCard({
          id: 'kanji-food',
          deckId: 'deck-1',
          template: 'kanji',
          front: '食',
          srs: makeSrs({
            introduced: true,
            due: Date.now() + 86_400_000,
            interval: 10,
            lastRating: 'easy',
          }),
        }),
      ],
      settings: makeSettings({ furigana: 'always', furiganaUnknownOnly: true }),
    })

    render(<TextReader text={text} onBack={() => {}} />)
    fireEvent.click(screen.getByText('texts.translationMode'))

    await waitFor(() => {
      expect(
        document.querySelector('.translation-workspace-text .furigana'),
      ).toBeTruthy()
    })
    expect(
      document.querySelector('.translation-workspace-text .furigana.is-hidden'),
    ).toBeTruthy()
    expect(
      document.querySelector('.translation-workspace-text .furigana:not(.is-hidden)'),
    ).toBeNull()
    expect(document.querySelector('.translation-workspace-text')?.textContent).toBe(
      '食べた。',
    )
  })
})
