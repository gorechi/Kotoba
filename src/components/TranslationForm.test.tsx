// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TranslationForm } from './TranslationForm'
import { speakJa } from '../lib/tts'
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
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('../lib/tts', () => ({
  speakJa: vi.fn(async () => ({ ok: true })),
}))

vi.mock('./FitText', () => ({
  FitText: () => null,
}))

const noop = () => {}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  window.getSelection()?.removeAllRanges()
})

describe('TranslationForm', () => {
  it('ищет карточки по выделенному тексту через контекстное меню', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест' })
    const card = makeCard({
      id: 'card-1',
      deckId: 'deck-1',
      front: 'はい',
      meaning: 'да',
    })
    store.data = makeData({ decks: [deck], cards: [card] })
    render(
      <TranslationForm
        sentence={{ start: 0, end: 3, text: 'はい。' }}
        translation=""
        onDraftChange={noop}
        onNavigate={noop}
        onSave={() => {}}
        onClose={() => {}}
      />,
    )

    const sentence = document.querySelector('.translation-form-jp') as HTMLElement
    const node = sentence.firstChild as Text
    const range = document.createRange()
    range.setStart(node, 0)
    range.setEnd(node, 2)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)

    fireEvent.contextMenu(sentence, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.lookupCards'))

    expect(screen.getByText('да')).toBeTruthy()
    expect(screen.getByText('Тест')).toBeTruthy()
  })

  it('сохраняет введённый перевод', () => {
    store.data = makeData()
    const onSave = vi.fn()
    render(
      <TranslationForm
        sentence={{ start: 0, end: 3, text: 'はい。' }}
        translation=""
        onDraftChange={noop}
        onNavigate={noop}
        onSave={onSave}
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('texts.translationLabel'), {
      target: { value: 'Да.' },
    })
    fireEvent.click(screen.getByText('common.save'))

    expect(onSave).toHaveBeenCalledWith('Да.', false)
  })

  it('показывает позицию, соседние предложения и озвучивает текст', () => {
    store.data = makeData()
    render(
      <TranslationForm
        sentence={{ start: 10, end: 16, text: 'はい。' }}
        translation=""
        position={2}
        total={5}
        previous="前の文。"
        next="次の文。"
        onDraftChange={noop}
        onNavigate={noop}
        onSave={() => {}}
        onClose={() => {}}
      />,
    )

    expect(screen.getByText('texts.translationPosition')).toBeTruthy()
    expect(screen.getByText('前の文。')).toBeTruthy()
    expect(screen.getByText('次の文。')).toBeTruthy()

    fireEvent.click(screen.getByLabelText('texts.speakSentence'))
    expect(speakJa).toHaveBeenCalledWith('はい。')
  })

  it('сохраняет и переходит к следующему по Ctrl+Enter', () => {
    store.data = makeData()
    const onSave = vi.fn()
    render(
      <TranslationForm
        sentence={{ start: 0, end: 3, text: 'はい。' }}
        translation=""
        hasNext
        onDraftChange={noop}
        onNavigate={noop}
        onSave={onSave}
        onClose={() => {}}
      />,
    )

    const field = screen.getByLabelText('texts.translationLabel')
    fireEvent.change(field, { target: { value: 'Да.' } })
    fireEvent.keyDown(field, { key: 'Enter', ctrlKey: true })

    expect(onSave).toHaveBeenCalledWith('Да.', true)
  })

  it('сохраняет и переходит кнопкой «Сохранить и следующее»', () => {
    store.data = makeData()
    const onSave = vi.fn()
    render(
      <TranslationForm
        sentence={{ start: 0, end: 3, text: 'はい。' }}
        translation=""
        hasNext
        onDraftChange={noop}
        onNavigate={noop}
        onSave={onSave}
        onClose={() => {}}
      />,
    )

    fireEvent.click(screen.getByText('texts.saveAndNext'))

    expect(onSave).toHaveBeenCalledWith('', true)
  })

  it('автосохраняет черновик', () => {
    vi.useFakeTimers()
    store.data = makeData()
    const onDraftChange = vi.fn()
    render(
      <TranslationForm
        sentence={{ start: 0, end: 3, text: 'はい。' }}
        translation=""
        onDraftChange={onDraftChange}
        onNavigate={noop}
        onSave={noop}
        onClose={noop}
      />,
    )

    fireEvent.change(screen.getByLabelText('texts.translationLabel'), {
      target: { value: 'Черновик.' },
    })
    vi.advanceTimersByTime(700)

    expect(onDraftChange).toHaveBeenCalledWith('Черновик.')
  })

  it('сохраняет черновик при закрытии', () => {
    store.data = makeData()
    const onDraftChange = vi.fn()
    const onClose = vi.fn()
    render(
      <TranslationForm
        sentence={{ start: 0, end: 3, text: 'はい。' }}
        translation=""
        onDraftChange={onDraftChange}
        onNavigate={noop}
        onSave={noop}
        onClose={onClose}
      />,
    )

    fireEvent.change(screen.getByLabelText('texts.translationLabel'), {
      target: { value: 'Черновик.' },
    })
    fireEvent.click(screen.getByText('common.close'))

    expect(onDraftChange).toHaveBeenCalledWith('Черновик.')
    expect(onClose).toHaveBeenCalled()
  })

  it('сохраняет по Enter, а Shift+Enter оставляет перенос строки', () => {
    store.data = makeData()
    const onSave = vi.fn()
    render(
      <TranslationForm
        sentence={{ start: 0, end: 3, text: 'はい。' }}
        translation=""
        hasNext
        onDraftChange={noop}
        onNavigate={noop}
        onSave={onSave}
        onClose={noop}
      />,
    )

    const field = screen.getByLabelText('texts.translationLabel')
    fireEvent.change(field, { target: { value: 'Да.' } })

    fireEvent.keyDown(field, { key: 'Enter', shiftKey: true })
    expect(onSave).not.toHaveBeenCalled()

    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onSave).toHaveBeenCalledWith('Да.', true)
  })

  it('обновляет предложение без пересоздания формы', () => {
    store.data = makeData()
    const { rerender } = render(
      <TranslationForm
        sentence={{ start: 0, end: 3, text: 'はい。' }}
        translation="Первый"
        onDraftChange={noop}
        onNavigate={noop}
        onSave={noop}
        onClose={noop}
      />,
    )

    const field = screen.getByLabelText(
      'texts.translationLabel',
    ) as HTMLTextAreaElement

    rerender(
      <TranslationForm
        sentence={{ start: 3, end: 7, text: 'いいえ。' }}
        translation="Второй"
        onDraftChange={noop}
        onNavigate={noop}
        onSave={noop}
        onClose={noop}
      />,
    )

    expect(screen.getByLabelText('texts.translationLabel')).toBe(field)
    expect(field.value).toBe('Второй')
    expect(screen.getByText('いいえ。')).toBeTruthy()
  })

  it('переходит к соседним предложениям', () => {
    store.data = makeData()
    const onNavigate = vi.fn()
    render(
      <TranslationForm
        sentence={{ start: 0, end: 3, text: 'はい。' }}
        translation=""
        hasPrevious
        hasNextSentence
        onDraftChange={noop}
        onNavigate={onNavigate}
        onSave={noop}
        onClose={noop}
      />,
    )

    fireEvent.click(screen.getByText('texts.previousSentence'))
    fireEvent.click(screen.getByText('texts.nextSentence'))

    expect(onNavigate.mock.calls).toEqual([[-1], [1]])
  })

  it('ищет карточки по изменённой форме', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест' })
    const card = makeCard({
      id: 'go',
      deckId: 'deck-1',
      front: '行く',
      meaning: 'идти',
    })
    store.data = makeData({ decks: [deck], cards: [card] })
    render(
      <TranslationForm
        sentence={{ start: 0, end: 6, text: '行きました。' }}
        translation=""
        onDraftChange={noop}
        onNavigate={noop}
        onSave={noop}
        onClose={noop}
      />,
    )

    const sentence = document.querySelector('.translation-form-jp') as HTMLElement
    const node = sentence.firstChild as Text
    const range = document.createRange()
    range.setStart(node, 0)
    range.setEnd(node, 5)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)

    fireEvent.contextMenu(sentence, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.lookupCards'))

    expect(screen.getByText('行く')).toBeTruthy()
    expect(screen.getByText('идти')).toBeTruthy()
  })

  it('создаёт карточку из выделенного слова с предложением в заметке', () => {
    const deck = makeDeck({ id: 'deck-1', name: 'Тест' })
    store.data = makeData({ decks: [deck], cards: [] })
    render(
      <TranslationForm
        sentence={{ start: 0, end: 3, text: 'はい。' }}
        translation=""
        onDraftChange={noop}
        onNavigate={noop}
        onSave={() => {}}
        onClose={() => {}}
      />,
    )

    const sentence = document.querySelector('.translation-form-jp') as HTMLElement
    const node = sentence.firstChild as Text
    const range = document.createRange()
    range.setStart(node, 0)
    range.setEnd(node, 2)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)

    fireEvent.contextMenu(sentence, { clientX: 20, clientY: 20 })
    fireEvent.click(screen.getByText('texts.createCard'))

    expect(screen.getByText('texts.createCardDeck')).toBeTruthy()
    fireEvent.click(screen.getByText('texts.createCardContinue'))

    const front = screen.getByLabelText('cardForm.front') as HTMLInputElement
    const note = screen.getByLabelText('cardForm.note') as HTMLTextAreaElement
    expect(front.value).toBe('はい')
    expect(note.value).toBe('はい。')

    fireEvent.change(screen.getByLabelText('cardForm.meaning'), {
      target: { value: 'да' },
    })
    fireEvent.click(screen.getByText('cardForm.add'))

    expect(screen.getByText('texts.cardCreated')).toBeTruthy()
    expect(screen.getByText('да')).toBeTruthy()
  })
})
