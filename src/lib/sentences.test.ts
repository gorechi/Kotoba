import { describe, expect, it } from 'vitest'
import { splitSentences } from './sentences'

describe('splitSentences', () => {
  it('делит по знакам конца предложения', () => {
    expect(splitSentences('はい。いいえ！本当？')).toEqual([
      { start: 0, end: 3, text: 'はい。' },
      { start: 3, end: 7, text: 'いいえ！' },
      { start: 7, end: 10, text: '本当？' },
    ])
  })

  it('оставляет закрывающие кавычки с предложением', () => {
    expect(splitSentences('「はい。」と言った。')).toEqual([
      { start: 0, end: 5, text: '「はい。」' },
      { start: 5, end: 10, text: 'と言った。' },
    ])
  })

  it('объединяет подряд идущие знаки', () => {
    expect(splitSentences('Что?! Да.')).toEqual([
      { start: 0, end: 5, text: 'Что?!' },
      { start: 6, end: 9, text: 'Да.' },
    ])
  })

  it('не теряет текст без знаков конца', () => {
    expect(splitSentences('  просто текст  ')).toEqual([
      { start: 2, end: 14, text: 'просто текст' },
    ])
  })

  it('пропускает пустой текст', () => {
    expect(splitSentences('   ')).toEqual([])
  })
})
