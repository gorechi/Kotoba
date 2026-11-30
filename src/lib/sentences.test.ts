import { describe, expect, it } from 'vitest'
import { splitSentences } from './sentences'

describe('splitSentences', () => {
  it('делит по знакам конца предложения', () => {
    expect(splitSentences('はい。いいえ！本当？')).toEqual([
      { start: 0, end: 3, text: 'はい。', paragraphStart: true },
      { start: 3, end: 7, text: 'いいえ！', paragraphStart: false },
      { start: 7, end: 10, text: '本当？', paragraphStart: false },
    ])
  })

  it('оставляет закрывающие кавычки с предложением', () => {
    expect(splitSentences('「はい。」と言った。')).toEqual([
      { start: 0, end: 5, text: '「はい。」', paragraphStart: true },
      { start: 5, end: 10, text: 'と言った。', paragraphStart: false },
    ])
  })

  it('объединяет подряд идущие знаки', () => {
    expect(splitSentences('Что?! Да.')).toEqual([
      { start: 0, end: 5, text: 'Что?!', paragraphStart: true },
      { start: 6, end: 9, text: 'Да.', paragraphStart: false },
    ])
  })

  it('не теряет текст без знаков конца', () => {
    expect(splitSentences('  просто текст  ')).toEqual([
      { start: 2, end: 14, text: 'просто текст', paragraphStart: true },
    ])
  })

  it('пропускает пустой текст', () => {
    expect(splitSentences('   ')).toEqual([])
  })

  it('начинает новый абзац после пустой строки', () => {
    expect(splitSentences('題\n\nはい。いいえ。\n\nさようなら。')).toEqual([
      { start: 0, end: 1, text: '題', paragraphStart: true },
      { start: 3, end: 6, text: 'はい。', paragraphStart: true },
      { start: 6, end: 10, text: 'いいえ。', paragraphStart: false },
      { start: 12, end: 18, text: 'さようなら。', paragraphStart: true },
    ])
  })

  it('считает абзацем пустую строку с пробелами', () => {
    expect(splitSentences('はい。\n \nいいえ。')).toEqual([
      { start: 0, end: 3, text: 'はい。', paragraphStart: true },
      { start: 6, end: 10, text: 'いいえ。', paragraphStart: true },
    ])
  })

  it('не считает абзацем одиночный перенос строки', () => {
    expect(splitSentences('はい。\nいいえ。')).toEqual([
      { start: 0, end: 3, text: 'はい。', paragraphStart: true },
      { start: 4, end: 8, text: 'いいえ。', paragraphStart: false },
    ])
  })
})
