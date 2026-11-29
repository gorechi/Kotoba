// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TranslationWorkspace } from './TranslationWorkspace'
import type { TextSentence } from '../lib/sentences'

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('../lib/tts', () => ({
  speakJa: vi.fn(async () => ({ ok: true })),
}))

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const sentences: TextSentence[] = [
  { start: 0, end: 3, text: 'はい。' },
  { start: 3, end: 7, text: 'いいえ。' },
]

const translations: Record<string, string> = { '0-3': 'Да.' }
const translationFor = (sentence: TextSentence) =>
  translations[`${sentence.start}-${sentence.end}`] ?? ''

describe('TranslationWorkspace', () => {
  it('показывает два столбца и автосохраняет перевод', () => {
    vi.useFakeTimers()
    const onDraftChange = vi.fn()
    render(
      <TranslationWorkspace
        sentences={sentences}
        translationFor={translationFor}
        onDraftChange={onDraftChange}
        onOpen={() => {}}
      />,
    )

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
    render(
      <TranslationWorkspace
        sentences={sentences}
        translationFor={translationFor}
        onDraftChange={onDraftChange}
        onOpen={() => {}}
      />,
    )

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

  it('фокусирует первое непереведённое предложение', () => {
    render(
      <TranslationWorkspace
        sentences={sentences}
        translationFor={translationFor}
        onDraftChange={() => {}}
        onOpen={() => {}}
      />,
    )

    fireEvent.click(screen.getByText('texts.continueTranslation'))

    expect(document.activeElement).toBe(
      document.querySelector('[data-translation-index="1"]'),
    )
  })

  it('открывает разбор предложения', () => {
    const onOpen = vi.fn()
    render(
      <TranslationWorkspace
        sentences={sentences}
        translationFor={translationFor}
        onDraftChange={() => {}}
        onOpen={onOpen}
      />,
    )

    fireEvent.click(screen.getAllByText('texts.studySentence')[1])

    expect(onOpen).toHaveBeenCalledWith(1)
  })
})
