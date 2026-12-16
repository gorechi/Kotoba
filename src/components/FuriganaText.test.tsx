// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { FuriganaText, renderTokenizedText } from './FuriganaText'
import type { TextToken } from '../lib/analysis/text-tokens'

afterEach(cleanup)

describe('FuriganaText', () => {
  it('рисует чтение только над кандзи, не меняя текст', () => {
    const { container } = render(<FuriganaText text="食べる" reading="たべる" />)
    const ruby = container.querySelector('.furigana')

    expect(ruby?.textContent).toBe('食')
    expect(ruby?.getAttribute('data-furigana')).toBe('た')
    expect(container.textContent).toBe('食べる')
  })

  it('показывает чтение рядом, если разложить не удалось', () => {
    const { container } = render(<FuriganaText text="食べる" reading="のむ" />)

    expect(container.querySelector('.furigana')).toBeNull()
    expect(container.querySelector('.furigana-fallback')?.textContent).toBe(
      '食べる',
    )
    expect(
      container.querySelector('.furigana-fallback')?.getAttribute('data-furigana'),
    ).toBe('のむ')
  })

  it('не добавляет разметку к кане и словам без чтения', () => {
    const { container } = render(<FuriganaText text="たべる" reading="たべる" />)

    expect(container.querySelector('.furigana')).toBeNull()
    expect(container.querySelector('.furigana-fallback')).toBeNull()
    expect(container.textContent).toBe('たべる')
  })
})

describe('renderTokenizedText', () => {
  const tokens: TextToken[] = [
    {
      surface: '食べた',
      base: '食べる',
      reading: 'タベタ',
      start: 0,
      end: 3,
      kind: 'word',
      known: true,
    },
    {
      surface: '。',
      start: 3,
      end: 4,
      kind: 'punctuation',
      known: false,
    },
  ]

  it('подставляет фуригану токенам с кандзи и сохраняет исходный текст', () => {
    const { container } = render(
      <div>{renderTokenizedText('食べた。', tokens, 0, true)}</div>,
    )

    expect(container.querySelector('.furigana')?.textContent).toBe('食')
    expect(container.textContent).toBe('食べた。')
  })

  it('при выключенной фуригане возвращает исходный текст', () => {
    const { container } = render(
      <div>{renderTokenizedText('食べた。', tokens, 0, false)}</div>,
    )

    expect(container.querySelector('.furigana')).toBeNull()
    expect(container.textContent).toBe('食べた。')
  })
})
