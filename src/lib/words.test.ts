import { describe, expect, it } from 'vitest'
import { splitWords } from './words'

describe('splitWords', () => {
  it('разбивает японский текст на слова и сохраняет смещения', () => {
    const text = '水曜日に東京へ行きました。'
    const words = splitWords(text)

    expect(words.map((word) => word.text).join('')).toBe(text)
    expect(words.find((word) => word.text === '水曜日')).toMatchObject({
      start: 0,
      end: 3,
      wordLike: true,
    })
    expect(words.find((word) => word.text === '東京')).toMatchObject({
      start: 4,
      end: 6,
    })
    expect(words.at(-1)).toMatchObject({ text: '。', wordLike: false })
  })

  it('не считает знаки препинания словами', () => {
    const words = splitWords('はい、いいえ。')
    const punctuation = words.filter((word) => !word.wordLike)

    expect(punctuation.map((word) => word.text)).toEqual(['、', '。'])
  })

  it('возвращает пустой список для пустого текста', () => {
    expect(splitWords('')).toEqual([])
  })
})
