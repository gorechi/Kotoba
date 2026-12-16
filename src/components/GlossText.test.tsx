// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { GlossText } from './GlossText'
import type { TextToken } from '../lib/analysis/text-tokens'

afterEach(cleanup)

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

describe('GlossText', () => {
  it('сочетает пометку и фуригану, сохраняя исходный текст', () => {
    const { container } = render(
      <GlossText
        text="食べた。"
        glosses={[{ term: '食べた', gloss: 'съел' }]}
        tokens={tokens}
        furigana
      />,
    )

    expect(container.querySelector('.text-gloss')?.textContent).toBe('食べた')
    expect(container.querySelector('.text-gloss .furigana')?.textContent).toBe('食')
    expect(container.textContent).toBe('食べた。')
  })

  it('подсвечивает формы слова по лемме и показывает исходное написание', () => {
    const text = '食べた。食べます。'
    const formTokens: TextToken[] = [
      { ...tokens[0] },
      {
        surface: '。',
        start: 3,
        end: 4,
        kind: 'punctuation',
        known: false,
      },
      {
        surface: '食べます',
        base: '食べる',
        reading: 'タベマス',
        start: 4,
        end: 8,
        kind: 'word',
        known: true,
      },
      {
        surface: '。',
        start: 8,
        end: 9,
        kind: 'punctuation',
        known: false,
      },
    ]
    const { container } = render(
      <GlossText
        text={text}
        glosses={[
          {
            term: '食べた',
            gloss: 'есть',
            lemma: '食べる',
            pos: '動詞',
          },
        ]}
        tokens={formTokens}
      />,
    )

    const highlights = [...container.querySelectorAll('.text-gloss')]
    expect(highlights.map((element) => element.textContent)).toEqual([
      '食べた',
      '食べます',
    ])
    expect(highlights.every((element) => element.getAttribute('title') === 'есть')).toBe(
      true,
    )
    expect(container.textContent).toBe(text)
  })
})
