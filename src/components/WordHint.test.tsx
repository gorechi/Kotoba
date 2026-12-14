// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { WordHint } from './WordHint'

const { analyzeWordHint } = vi.hoisted(() => ({
  analyzeWordHint: vi.fn(),
}))

vi.mock('../lib/analysis', () => ({ analyzeWordHint }))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

afterEach(() => {
  cleanup()
  analyzeWordHint.mockReset()
})

describe('WordHint', () => {
  it('показывает часть речи, лемму, чтение и форму', async () => {
    analyzeWordHint.mockResolvedValue({
      status: 'found',
      surface: '食べた',
      lemma: '食べる',
      formReading: { kana: 'たべた', transcription: 'tabeta' },
      lemmaReading: { kana: 'たべる', transcription: 'taberu' },
      kinds: ['verb', 'noun'],
      likelyKind: 'verb',
      verbClass: 'ichidan',
      adjectiveClass: null,
      formLabelKey: 'verbForm.ta',
    })

    const { container } = render(
      <WordHint
        sentence="食べた"
        start={0}
        end={3}
        transcription="romaji"
        showSurface
      />,
    )

    await waitFor(() => {
      expect(screen.getByText('wordHint.title')).toBeTruthy()
    })
    const text = container.textContent ?? ''
    expect(text).toContain('食べた')
    expect(text).toContain('pos.verb')
    expect(text).toContain('pos.noun')
    expect(text).toContain('verbForm.classIchidan')
    expect(text).toContain('wordHint.lemma')
    expect(text).toContain('食べる')
    expect(text).toContain('たべる')
    expect(text).toContain('taberu')
    expect(text).toContain('wordHint.formReading')
    expect(text).toContain('たべた')
    expect(text).toContain('tabeta')
    expect(text).toContain('verbForm.ta')
    expect(analyzeWordHint).toHaveBeenCalledWith('食べた', 0, 3, {
      transcription: 'romaji',
    })
  })

  it('показывает чтения одиночного кандзи', async () => {
    analyzeWordHint.mockResolvedValue({
      status: 'kanji',
      surface: '食',
      on: [{ kana: 'しょく', transcription: 'shoku' }],
      kun: [{ kana: 'たべる', transcription: 'taberu' }],
    })

    const { container } = render(
      <WordHint sentence="食" start={0} end={1} transcription="cyrillic" />,
    )

    await waitFor(() => {
      expect(screen.getByText('wordHint.on')).toBeTruthy()
    })
    expect(container.textContent).toContain('しょく')
    expect(container.textContent).toContain('shoku')
    expect(container.textContent).toContain('wordHint.kun')
    expect(container.textContent).toContain('たべる')
    expect(analyzeWordHint).toHaveBeenCalledWith('食', 0, 1, {
      transcription: 'cyrillic',
    })
  })

  it('спокойно сообщает, что слова нет в словаре', async () => {
    analyzeWordHint.mockResolvedValue({
      status: 'unknown',
      surface: 'ぬへへふ',
    })

    render(
      <WordHint
        sentence="ぬへへふ"
        start={0}
        end={4}
        transcription="romaji"
        showSurface
      />,
    )

    await waitFor(() => {
      expect(screen.getByText('wordHint.notFound')).toBeTruthy()
    })
    expect(screen.getByText('ぬへへふ')).toBeTruthy()
  })
})
