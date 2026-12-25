// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { FuriganaText, renderTokenizedText } from './FuriganaText'
import type { TextToken } from '../lib/analysis/text-tokens'
import { buildKnownCharacterIndex } from '../lib/known-characters'
import { makeCard, makeSrs } from '../test/factories'

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime()

function knownIndex(fronts: string[]) {
  return buildKnownCharacterIndex(
    fronts.map((front, index) =>
      makeCard({
        id: `known-${index}`,
        front,
        template: 'kanji',
        srs: makeSrs({
          introduced: true,
          due: NOW + 86_400_000,
          interval: 10,
          lastRating: 'easy',
        }),
      }),
    ),
    NOW,
  )
}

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

  it('в скрытом состоянии сохраняет разметку для стабильного переноса', () => {
    const { container } = render(
      <FuriganaText text="学生" reading="がくせい" visible={false} />,
    )

    const ruby = container.querySelector('.furigana.is-hidden')
    expect(ruby?.textContent).toBe('学生')
    expect(container.textContent).toBe('学生')
  })

  it('скрывает чтение только над изученными кандзи, сохраняя текст', () => {
    const { container } = render(
      <FuriganaText
        text="食べ物"
        reading="たべもの"
        knownCharacters={knownIndex(['食'])}
      />,
    )

    const rubies = [...container.querySelectorAll('.furigana')]
    expect(rubies.map((ruby) => ruby.textContent)).toEqual(['食', '物'])
    expect(rubies.map((ruby) => ruby.classList.contains('is-hidden'))).toEqual([
      true,
      false,
    ])
    expect(container.textContent).toBe('食べ物')
  })

  it('скрывает чтение целиком, если все кандзи изучены', () => {
    const { container } = render(
      <FuriganaText
        text="学生"
        reading="がくせい"
        knownCharacters={knownIndex(['学', '生'])}
      />,
    )

    const rubies = container.querySelectorAll('.furigana.is-hidden')
    expect(rubies).toHaveLength(1)
    expect(rubies[0].textContent).toBe('学生')
    expect(container.querySelector('.furigana:not(.is-hidden)')).toBeNull()
    expect(container.textContent).toBe('学生')
  })

  it('скрывает чтение рядом, если все кандзи слова изучены', () => {
    const { container } = render(
      <FuriganaText
        text="食べる"
        reading="のむ"
        knownCharacters={knownIndex(['食'])}
      />,
    )

    expect(container.querySelector('.furigana')).toBeNull()
    expect(container.querySelector('.furigana-fallback.is-hidden')?.textContent).toBe(
      '食べる',
    )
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

  it('при выключенной фуригане сохраняет разметку токенов скрытой', () => {
    const { container } = render(
      <div>{renderTokenizedText('食べた。', tokens, 0, false)}</div>,
    )

    expect(container.querySelector('.furigana.is-hidden')).toBeTruthy()
    expect(container.querySelector('.furigana:not(.is-hidden)')).toBeNull()
    expect(container.textContent).toBe('食べた。')
  })

  it('передаёт фильтр изученных кандзи в токены', () => {
    const { container } = render(
      <div>
        {renderTokenizedText(
          '食べた。',
          tokens,
          0,
          true,
          'furigana',
          knownIndex(['食']),
        )}
      </div>,
    )

    expect(container.querySelector('.furigana.is-hidden')?.textContent).toBe('食')
    expect(container.querySelector('.furigana:not(.is-hidden)')).toBeNull()
    expect(container.textContent).toBe('食べた。')
  })
})
