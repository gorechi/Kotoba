// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TranslationForm } from './TranslationForm'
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
  useI18n: () => ({ t: (key: string) => key }),
}))

afterEach(() => {
  cleanup()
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
        onSave={onSave}
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('texts.translationLabel'), {
      target: { value: 'Да.' },
    })
    fireEvent.click(screen.getByText('common.save'))

    expect(onSave).toHaveBeenCalledWith('Да.')
  })
})
