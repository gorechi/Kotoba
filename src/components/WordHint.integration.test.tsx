// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { AppData } from '../types'
import { makeData, makeDeck, makeSettings } from '../test/factories'
import { createTextDocument } from '../lib/texts'
import { TextReader } from './TextReader'
import { TranslationWorkspace } from './TranslationWorkspace'
import { CardForm } from './CardForm'

const { store, analyzeWordHint } = vi.hoisted(() => ({
  store: {
    data: null as unknown as AppData,
    update: vi.fn(),
    trackWork: vi.fn(),
    setSettings: vi.fn(),
  },
  analyzeWordHint: vi.fn(),
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key, locale: { intl: 'en-US' } }),
}))

vi.mock('../lib/tts', () => ({ speakJa: vi.fn() }))

vi.mock('../lib/clipboard', () => ({
  writeClipboardText: vi.fn(async () => true),
}))

vi.mock('./FitText', () => ({
  FitText: ({ text }: { text: string }) => text,
}))

vi.mock('../lib/analysis', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/analysis')>()
  return { ...actual, analyzeWordHint }
})

const FOUND_HINT = {
  status: 'found' as const,
  surface: '食べた',
  lemma: '食べる',
  formReading: { kana: 'たべた', transcription: 'tabeta' },
  lemmaReading: { kana: 'たべる', transcription: 'taberu' },
  kinds: ['verb' as const],
  likelyKind: 'verb' as const,
  verbClass: 'ichidan' as const,
  adjectiveClass: null,
  formLabelKey: 'verbForm.ta',
}

function rangeForText(root: HTMLElement, target: string): Range {
  const full = root.textContent ?? ''
  const index = full.indexOf(target)
  if (index < 0) throw new Error(`Text not found: ${target}`)
  const startIndex = index
  const endIndex = index + target.length
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let offset = 0
  let startNode: Text | null = null
  let endNode: Text | null = null
  let startOffset = 0
  let endOffset = 0
  let node = walker.nextNode() as Text | null
  while (node) {
    const length = node.textContent?.length ?? 0
    const nextOffset = offset + length
    if (!startNode && startIndex >= offset && startIndex < nextOffset) {
      startNode = node
      startOffset = startIndex - offset
    }
    if (!endNode && endIndex > offset && endIndex <= nextOffset) {
      endNode = node
      endOffset = endIndex - offset
    }
    offset = nextOffset
    if (startNode && endNode) break
    node = walker.nextNode() as Text | null
  }
  if (!startNode || !endNode) throw new Error(`Range not found: ${target}`)
  const range = document.createRange()
  range.setStart(startNode, startOffset)
  range.setEnd(endNode, endOffset)
  return range
}

beforeEach(() => {
  store.update.mockReset()
  store.trackWork.mockReset()
  store.setSettings.mockReset()
  analyzeWordHint.mockReset()
  analyzeWordHint.mockResolvedValue(FOUND_HINT)
  store.data = makeData({
    decks: [makeDeck({ id: 'deck-1', name: 'Слова' })],
    settings: makeSettings(),
  })
})

afterEach(() => {
  cleanup()
  window.getSelection()?.removeAllRanges()
})

describe('word-pos-lemma: читалка', () => {
  it('показывает разбор слова в существующем поповере', async () => {
    const text = createTextDocument('Текст', '今日は', 1)
    store.data = {
      ...store.data,
      texts: [text],
    }
    render(<TextReader text={text} onBack={() => {}} />)

    fireEvent.click(screen.getByText('texts.cardsMode'))
    fireEvent.click(screen.getByText('今日'))

    await waitFor(() => {
      expect(analyzeWordHint).toHaveBeenCalledWith('今日は', 0, 2, {
        transcription: 'romaji',
      })
    })
    await waitFor(() => {
      expect(document.querySelector('.text-popover')?.textContent).toContain(
        'wordHint.title',
      )
    })
  })

  it('открывает разбор выделенного слова с клавиатуры', async () => {
    const text = createTextDocument('Текст', '今日は', 1)
    store.data = { ...store.data, texts: [text] }
    render(<TextReader text={text} onBack={() => {}} />)

    fireEvent.click(screen.getByText('texts.cardsMode'))
    const reader = document.querySelector('.text-reader') as HTMLElement
    const range = rangeForText(reader, '今日')
    const selection = window.getSelection() as Selection
    selection.removeAllRanges()
    selection.addRange(range)

    fireEvent.keyDown(window, { key: 'F10', shiftKey: true })

    await waitFor(() => {
      expect(document.querySelector('.text-popover')?.textContent).toContain(
        'wordHint.title',
      )
    })
    expect(analyzeWordHint).toHaveBeenCalled()
  })
})

describe('word-pos-lemma: режим перевода', () => {
  it('открывает разбор через пункт контекстного меню', async () => {
    const sentence = { start: 0, end: 7, text: '今日は食べた。', paragraphStart: false }
    const { container } = render(
      <TranslationWorkspace
        sentences={[sentence]}
        translationFor={() => ''}
        onDraftChange={() => {}}
        searchCards={[]}
        availableDecks={[]}
        decksById={new Map()}
        glosses={[]}
        showGlosses={false}
        transcription="cyrillic"
        onToggleGlosses={() => {}}
        onSetGloss={() => {}}
      />,
    )

    const source = container.querySelector(
      '.translation-workspace-text',
    ) as HTMLElement
    const range = rangeForText(source, '食べた')
    const selection = window.getSelection() as Selection
    selection.removeAllRanges()
    selection.addRange(range)

    fireEvent.contextMenu(source, { clientX: 40, clientY: 40 })
    fireEvent.click(await screen.findByText('texts.parseWord'))

    await waitFor(() => {
      expect(analyzeWordHint).toHaveBeenCalledWith('今日は食べた。', 3, 6, {
        transcription: 'cyrillic',
      })
    })
    await waitFor(() => {
      expect(container.textContent).toContain('wordHint.title')
    })
  })
})

describe('word-pos-lemma: редактор карточки', () => {
  it('показывает справочную подсказку для введённого слова', async () => {
    render(
      <CardForm
        deckId="deck-1"
        initialFront="食べた"
        initialTemplate="word"
        onClose={() => {}}
      />,
    )

    await waitFor(
      () => {
        expect(analyzeWordHint).toHaveBeenCalledWith('食べた', 0, 3, {
          transcription: 'romaji',
        })
      },
      { timeout: 2500 },
    )
  })
})
