// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TranslationWorkspace } from './TranslationWorkspace'
import type { TextSentence } from '../lib/sentences'
import type { TextToken } from '../lib/analysis/text-tokens'
import { makeCard, makeData, makeDeck } from '../test/factories'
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
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('../lib/tts', () => ({
  speakJa: vi.fn(async () => ({ ok: true })),
}))

vi.mock('./FitText', () => ({
  FitText: () => null,
}))

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

beforeEach(() => {
  store.data = makeData()
  writeClipboardText.mockClear()
})

const sentences: TextSentence[] = [
  { start: 0, end: 3, text: 'はい。', paragraphStart: true },
  { start: 3, end: 7, text: 'いいえ。', paragraphStart: false },
]

const translations: Record<string, string> = { '0-3': 'Да.' }
const translationFor = (sentence: TextSentence) =>
  translations[`${sentence.start}-${sentence.end}`] ?? ''

const baseProps = {
  sentences,
  translationFor,
  onDraftChange: () => {},
  searchCards: [],
  availableDecks: [],

  decksById: new Map(),
  glosses: [],
  showGlosses: true,
  onToggleGlosses: () => {},
  onSetGloss: () => {},
}

const selectText = (element: HTMLElement, text: string) => {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const node = walker.nextNode() as Text
  const range = document.createRange()
  range.setStart(node, 0)
  range.setEnd(node, Math.min(text.length, node.textContent.length))
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

describe('TranslationWorkspace', () => {
  it('показывает два столбца и автосохраняет перевод', () => {
    vi.useFakeTimers()
    const onDraftChange = vi.fn()
    render(<TranslationWorkspace {...baseProps} onDraftChange={onDraftChange} />)

    expect(screen.getByText('texts.original')).toBeTruthy()
    expect(screen.getByText('はい。')).toBeTruthy()
    expect(screen.getByText('いいえ。')).toBeTruthy()

    const second = document.querySelector(
      '[data-translation-index="1"]',
    ) as HTMLTextAreaElement
    fireEvent.change(second, { target: { value: 'Нет.' } })
    vi.advanceTimersByTime(700)

    expect(onDraftChange).toHaveBeenCalledWith(sentences[1], 'Нет.')
  })

  it('по Enter сохраняет и переводит фокус на следующую строку', () => {
    const onDraftChange = vi.fn()
    render(<TranslationWorkspace {...baseProps} onDraftChange={onDraftChange} />)

    const first = document.querySelector(
      '[data-translation-index="0"]',
    ) as HTMLTextAreaElement
    const second = document.querySelector(
      '[data-translation-index="1"]',
    ) as HTMLTextAreaElement

    fireEvent.change(first, { target: { value: 'Ага.' } })
    fireEvent.keyDown(first, { key: 'Enter' })

    expect(onDraftChange).toHaveBeenCalledWith(sentences[0], 'Ага.')
    expect(document.activeElement).toBe(second)
  })

  it('открывает просмотр перевода с абзацами и многоточиями', () => {
    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[
          { start: 0, end: 3, text: 'はい。', paragraphStart: true },
          { start: 3, end: 7, text: 'いいえ。', paragraphStart: false },
          { start: 7, end: 13, text: 'さようなら。', paragraphStart: true },
        ]}
        translationFor={(sentence) =>
          sentence.start === 0 ? 'Да.' : sentence.start === 7 ? 'Пока.' : ''
        }
      />,
    )

    fireEvent.click(screen.getByText('texts.previewTranslation'))

    expect(screen.getByText('texts.previewTranslationTitle')).toBeTruthy()
    expect(
      screen.getByText('Да. …', { selector: '.translation-preview p' }),
    ).toBeTruthy()
    expect(
      screen.getByText('Пока.', { selector: '.translation-preview p' }),
    ).toBeTruthy()
  })

  it('показывает многоточия вместо непереведённых предложений', () => {
    render(
      <TranslationWorkspace
        {...baseProps}
        translationFor={() => ''}
      />,
    )

    fireEvent.click(screen.getByText('texts.previewTranslation'))

    expect(screen.getByText('… …')).toBeTruthy()
  })

  it('ищет карточки по выделенному тексту', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', defaultTemplate: 'word' })
    const card = makeCard({
      id: 'card-1',
      deckId: 'deck-1',
      front: 'はい',
      meaning: 'да',
    })
    store.data = makeData({ decks: [deck], cards: [card] })

    render(
      <TranslationWorkspace
        {...baseProps}
        searchCards={[card]}
        availableDecks={[deck]}

        decksById={new Map([[deck.id, deck]])}
      />,
    )

    const text = document.querySelector('.translation-workspace-text') as HTMLElement
    selectText(text, 'はい')
    fireEvent.contextMenu(text, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.lookupCards'))

    expect(screen.getByText('да')).toBeTruthy()
    expect(screen.getByText('Тест')).toBeTruthy()
  })

  it('копирует выделенный текст и отделяет действие от пунктов про карточку', async () => {
    render(<TranslationWorkspace {...baseProps} />)

    const text = document.querySelector('.translation-workspace-text') as HTMLElement
    selectText(text, 'はい')
    fireEvent.contextMenu(text, { clientX: 20, clientY: 20 })

    const menu = document.querySelector('.translation-lookup-menu')
    const separator = menu?.querySelector('.context-menu-separator')
    expect(separator).toBeTruthy()
    expect(separator?.previousElementSibling?.querySelector('span')?.textContent).toBe(
      'contextMenu.copy',
    )
    expect(separator?.previousElementSibling?.querySelector('kbd')?.textContent).toBe(
      'Ctrl+C',
    )

    fireEvent.click(screen.getByText('contextMenu.copy'))

    await vi.waitFor(() => {
      expect(writeClipboardText).toHaveBeenCalledWith('はい')
    })
    await vi.waitFor(() => {
      expect(screen.queryByText('texts.lookupCards')).toBeNull()
    })
  })

  it('подсвечивает все вхождения пометки', () => {
    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[
          { start: 0, end: 7, text: 'リョウとリョ。', paragraphStart: true },
        ]}
        glosses={[
          { term: 'リョ', gloss: 'Рё' },
          { term: 'リョウ', gloss: 'Рё-сан' },
        ]}
      />,
    )

    const glosses = [...document.querySelectorAll('.text-gloss')]
    expect(glosses).toHaveLength(2)
    expect(glosses.map((element) => element.textContent)).toEqual(['リョウ', 'リョ'])
    expect(glosses.map((element) => element.getAttribute('title'))).toEqual([
      'Рё-сан',
      'Рё',
    ])
  })

  it('подсвечивает формы слова по лемме в переводе', () => {
    const text = '食べた。食べます。'
    const tokens: TextToken[] = [
      {
        surface: '食べた',
        base: '食べる',
        pos: '動詞',
        start: 0,
        end: 3,
        kind: 'word',
        known: true,
      },
      {
        surface: '食べます',
        base: '食べる',
        pos: '動詞',
        start: 4,
        end: 8,
        kind: 'word',
        known: true,
      },
    ]
    const onSetGloss = vi.fn()
    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[{ start: 0, end: 9, text, paragraphStart: true }]}
        glosses={[
          {
            term: '食べた',
            gloss: 'есть',
            lemma: '食べる',
            pos: '動詞',
          },
        ]}
        tokens={tokens}
        onSetGloss={onSetGloss}
      />,
    )

    const highlights = [...document.querySelectorAll('.text-gloss')]
    expect(highlights.map((element) => element.textContent)).toEqual([
      '食べた',
      '食べます',
    ])

    fireEvent.contextMenu(highlights[1], { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.glossRemove'))
    expect(onSetGloss).toHaveBeenCalledWith('食べた', null)
  })

  it('скрывает пометки по флагу и переключает их видимость', () => {
    const onToggleGlosses = vi.fn()
    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[
          { start: 0, end: 7, text: 'リョウとリョ。', paragraphStart: true },
        ]}
        glosses={[{ term: 'リョ', gloss: 'Рё' }]}
        showGlosses={false}
        onToggleGlosses={onToggleGlosses}
      />,
    )

    expect(document.querySelectorAll('.text-gloss')).toHaveLength(0)

    fireEvent.click(screen.getByLabelText('texts.glossMarks'))
    expect(onToggleGlosses).toHaveBeenCalled()
  })

  it('открывает действия пометки по правому клику на подсветку', () => {
    const onSetGloss = vi.fn()
    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[{ start: 0, end: 3, text: 'はい。', paragraphStart: true }]}
        glosses={[{ term: 'はい', gloss: 'да' }]}
        onSetGloss={onSetGloss}
      />,
    )

    const gloss = document.querySelector('.text-gloss') as HTMLElement
    fireEvent.contextMenu(gloss, { clientX: 20, clientY: 20 })

    expect(screen.getByText('texts.glossEdit')).toBeTruthy()
    expect(screen.getByText('texts.glossRemove')).toBeTruthy()

    fireEvent.click(screen.getByText('texts.glossRemove'))
    expect(onSetGloss).toHaveBeenCalledWith('はい', null)
  })

  it('добавляет пометку из выделенного фрагмента', () => {
    const onSetGloss = vi.fn()
    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[{ start: 0, end: 3, text: 'はい。', paragraphStart: true }]}
        onSetGloss={onSetGloss}
      />,
    )

    const text = document.querySelector('.translation-workspace-text') as HTMLElement
    selectText(text, 'はい')
    fireEvent.contextMenu(text, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.glossAction'))

    expect(screen.getByText('texts.glossTitle')).toBeTruthy()
    const input = screen.getByLabelText('texts.glossLabel') as HTMLInputElement
    expect(input.value).toBe('')

    fireEvent.change(input, { target: { value: 'да' } })
    fireEvent.click(screen.getByText('common.save'))

    expect(onSetGloss).toHaveBeenCalledWith('はい', 'да')
  })

  it('показывает существующую пометку и удаляет её', () => {
    const onSetGloss = vi.fn()
    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[{ start: 0, end: 3, text: 'はい。', paragraphStart: true }]}
        glosses={[{ term: 'はい', gloss: 'да' }]}
        onSetGloss={onSetGloss}
      />,
    )

    const text = document.querySelector('.translation-workspace-text') as HTMLElement
    selectText(text, 'はい')
    fireEvent.contextMenu(text, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.glossAction'))

    const input = screen.getByLabelText('texts.glossLabel') as HTMLInputElement
    expect(input.value).toBe('да')

    fireEvent.click(screen.getByText('texts.glossRemove'))

    expect(onSetGloss).toHaveBeenCalledWith('はい', null)
  })

  it('находит карточку по изменённой форме', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', defaultTemplate: 'word' })
    const card = makeCard({
      id: 'go',
      deckId: 'deck-1',
      front: '行く',
      meaning: 'идти',
    })
    store.data = makeData({ decks: [deck], cards: [card] })

    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[{ start: 0, end: 6, text: '行きました。', paragraphStart: true }]}
        translationFor={() => ''}
        searchCards={[card]}
        availableDecks={[deck]}

        decksById={new Map([[deck.id, deck]])}
      />,
    )

    const text = document.querySelector('.translation-workspace-text') as HTMLElement
    selectText(text, '行きました')
    fireEvent.contextMenu(text, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.lookupCards'))

    expect(screen.getByText('行く')).toBeTruthy()
    expect(screen.getByText('идти')).toBeTruthy()
  })

  it('создаёт карточку из выделенного слова', async () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', defaultTemplate: 'word' })
    store.data = makeData({ decks: [deck], cards: [] })

    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[{ start: 0, end: 3, text: 'はい。', paragraphStart: true }]}
        translationFor={() => ''}
        searchCards={[]}
        availableDecks={[deck]}
        decksById={new Map([[deck.id, deck]])}
      />,
    )

    const text = document.querySelector('.translation-workspace-text') as HTMLElement
    selectText(text, 'はい')
    fireEvent.contextMenu(text, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.createCard'))
    expect(await screen.findByText('texts.createCardDeck')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('texts.createCardDeck'))
    fireEvent.click(screen.getByRole('option', { name: 'Тест' }))

    fireEvent.click(screen.getByText('texts.createCardContinue'))

    const front = screen.getByLabelText('cardForm.front') as HTMLInputElement
    const note = screen.getByLabelText('cardForm.note') as HTMLTextAreaElement
    expect(front.value).toBe('はい')
    expect(note.value).toBe('')
  })

  it('не предлагает создать карточку, если она уже есть', async () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест', defaultTemplate: 'word' })
    const card = makeCard({
      id: 'hai',
      deckId: 'deck-1',
      front: 'はい',
      meaning: 'да',
    })
    store.data = makeData({ decks: [deck], cards: [card] })

    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[{ start: 0, end: 3, text: 'はい。', paragraphStart: true }]}
        translationFor={() => ''}
        searchCards={[card]}
        availableDecks={[deck]}
        decksById={new Map([[deck.id, deck]])}
      />,
    )

    const text = document.querySelector('.translation-workspace-text') as HTMLElement
    selectText(text, 'はい')
    fireEvent.contextMenu(text, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.createCard'))

    expect(await screen.findByText('texts.lookupResults')).toBeTruthy()
    expect(screen.queryByText('texts.createCardDeck')).toBeNull()
  })

  it('создаёт карточку глагола от базовой формы из перевода', async () => {
    const verbDeck = makeDeck({ id: 'verbs', name: 'Глаголы', defaultTemplate: 'verb' })
    const wordDeck = makeDeck({ id: 'words', name: 'Слова', defaultTemplate: 'word' })
    const kanjiDeck = makeDeck({ id: 'kanji', name: 'Кандзи', defaultTemplate: 'kanji' })
    const card = makeCard({ id: 'other', deckId: 'words', front: '別', meaning: 'другое' })
    store.data = makeData({ decks: [verbDeck, wordDeck, kanjiDeck], cards: [card] })

    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[{ start: 0, end: 6, text: '行きました。', paragraphStart: true }]}
        translationFor={() => ''}
        searchCards={[card]}
        availableDecks={[verbDeck, wordDeck, kanjiDeck]}
        decksById={
          new Map([
            [verbDeck.id, verbDeck],
            [wordDeck.id, wordDeck],
            [kanjiDeck.id, kanjiDeck],
          ])
        }
      />,
    )

    const text = document.querySelector('.translation-workspace-text') as HTMLElement
    selectText(text, '行きました')
    fireEvent.contextMenu(text, { clientX: 20, clientY: 20 })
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
    expect(screen.getByLabelText('cardForm.front')).toHaveProperty('value', 'いく')
    expect(screen.getByLabelText('cardForm.kanjiForm')).toHaveProperty('value', '行く')
    expect(screen.getByLabelText('cardForm.reading')).toHaveProperty('value', 'iku')
    expect(screen.getByLabelText('cardForm.note')).toHaveProperty('value', '')
  })

  it('для одного кандзи выбирает шаблон кандзи и колоду кандзи по умолчанию', async () => {
    const kanaDeck = makeDeck({ id: 'kana', name: 'Кана', defaultTemplate: 'kana' })
    const kanjiDeck = makeDeck({ id: 'kanji', name: 'Иероглифы', defaultTemplate: 'kanji' })

    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[{ start: 0, end: 2, text: '猫。', paragraphStart: true }]}
        translationFor={() => ''}
        availableDecks={[kanaDeck, kanjiDeck]}
        decksById={
          new Map([
            [kanaDeck.id, kanaDeck],
            [kanjiDeck.id, kanjiDeck],
          ])
        }
      />,
    )

    const text = document.querySelector('.translation-workspace-text') as HTMLElement
    selectText(text, '猫')
    fireEvent.contextMenu(text, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.createCard'))

    const deckTrigger = (await screen.findByLabelText(
      'texts.createCardDeck',
    )) as HTMLElement
    expect(deckTrigger.textContent).toContain('cardForm.deckPlaceholder')
    fireEvent.click(deckTrigger)

    expect(screen.getByText('texts.deckGroupKanji')).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Иероглифы' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: 'Кана' })).toBeNull()

    fireEvent.click(screen.getByRole('option', { name: 'Иероглифы' }))
    fireEvent.click(screen.getByText('texts.createCardContinue'))

    expect(
      screen.getByLabelText('cardForm.template').textContent,
    ).toContain('kanji')
  })

  it('создаёт фразу из предложения с переводом и сохраняет источник', async () => {
    const deck = makeDeck({
      id: 'phrase-deck',
      name: 'Фразы',
      defaultTemplate: 'phrase',
    })
    const onCardMarked = vi.fn()
    store.data = makeData({ decks: [deck], cards: [] })
    store.update.mockClear()

    render(
      <TranslationWorkspace
        {...baseProps}
        sentences={[
          { start: 10, end: 17, text: 'お疲れ様です。', paragraphStart: true },
        ]}
        translationFor={() => 'Спасибо за работу.'}
        searchCards={[]}
        availableDecks={[deck]}
        decksById={new Map([[deck.id, deck]])}
        textId="text-1"
        textTitle="Урок"
        textSource="https://example.com"
        onCardMarked={onCardMarked}
      />,
    )

    const container = document.querySelector(
      '.translation-workspace-text',
    ) as HTMLElement
    selectText(container, 'お疲れ様です。')
    fireEvent.contextMenu(container, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.createPhrase'))

    fireEvent.click(screen.getByLabelText('texts.createCardDeck'))
    fireEvent.click(screen.getByRole('option', { name: 'Фразы' }))
    fireEvent.click(screen.getByText('texts.createCardContinue'))

    expect(screen.getByLabelText('phraseForm.front')).toHaveProperty(
      'value',
      'お疲れ様です。',
    )
    expect(screen.getByLabelText('phraseForm.natural')).toHaveProperty(
      'value',
      'Спасибо за работу.',
    )
    expect(screen.getByLabelText('cardForm.note')).toHaveProperty('value', '')
    fireEvent.click(screen.getByText('cardForm.add'))

    await vi.waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: Card[]
    }
    const created = update(store.data).cards[0]
    expect(created).toMatchObject({
      template: 'phrase',
      front: 'お疲れ様です。',
      meaning: 'Спасибо за работу.',
      note: '',
      origin: {
        textId: 'text-1',
        textTitle: 'Урок',
        textSource: 'https://example.com',
        quote: 'お疲れ様です。',
        start: 10,
        end: 17,
        sentence: 'お疲れ様です。',
        sentenceStart: 10,
        sentenceEnd: 17,
      },
    })
    expect(onCardMarked).toHaveBeenCalledWith(
      expect.objectContaining({ id: created.id }),
      10,
      17,
    )
  })
})
