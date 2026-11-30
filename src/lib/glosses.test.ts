import { describe, expect, it } from 'vitest'
import { findGlossMatches, setTextGloss } from './glosses'
import { createTextDocument } from './texts'
import { makeData } from '../test/factories'

describe('setTextGloss', () => {
  it('добавляет пометку и обрезает пробелы', () => {
    const text = createTextDocument('Текст', 'リョウとアキ。', 1)
    const data = makeData({ texts: [text] })

    const next = setTextGloss(data, text.id, ' リョ ', ' Рё ')

    expect(next.texts[0].glosses).toEqual([{ term: 'リョ', gloss: 'Рё' }])
  })

  it('обновляет существующую пометку, не меняя порядок', () => {
    const text = {
      ...createTextDocument('Текст', 'リョウとアキ。', 1),
      glosses: [
        { term: 'リョ', gloss: 'Рё' },
        { term: 'アキ', gloss: 'Аки' },
      ],
    }
    const data = makeData({ texts: [text] })

    const next = setTextGloss(data, text.id, 'アキ', 'Аки-сан')

    expect(next.texts[0].glosses).toEqual([
      { term: 'リョ', gloss: 'Рё' },
      { term: 'アキ', gloss: 'Аки-сан' },
    ])
  })

  it('удаляет пометку пустым переводом', () => {
    const text = {
      ...createTextDocument('Текст', 'リョウ。', 1),
      glosses: [{ term: 'リョ', gloss: 'Рё' }],
    }
    const data = makeData({ texts: [text] })

    const next = setTextGloss(data, text.id, 'リョ', null)

    expect(next.texts[0].glosses).toEqual([])
  })

  it('не трогает другие тексты', () => {
    const first = createTextDocument('Первый', 'リョウ。', 1)
    const second = createTextDocument('Второй', 'リョウ。', 2)
    const data = makeData({ texts: [first, second] })

    const next = setTextGloss(data, first.id, 'リョ', 'Рё')

    expect(next.texts[1]).toBe(second)
  })
})

describe('findGlossMatches', () => {
  it('находит все вхождения пометки', () => {
    const matches = findGlossMatches('リョウとリョ。', [{ term: 'リョ', gloss: 'Рё' }])

    expect(matches).toEqual([
      { start: 0, end: 2, term: 'リョ', gloss: 'Рё' },
      { start: 4, end: 6, term: 'リョ', gloss: 'Рё' },
    ])
  })

  it('при наложении выбирает более длинный фрагмент', () => {
    const matches = findGlossMatches('リョウとリョ。', [
      { term: 'リョ', gloss: 'Рё' },
      { term: 'リョウ', gloss: 'Рё-сан' },
    ])

    expect(matches).toEqual([
      { start: 0, end: 3, term: 'リョウ', gloss: 'Рё-сан' },
      { start: 4, end: 6, term: 'リョ', gloss: 'Рё' },
    ])
  })

  it('пропускает пустые пометки и текст без совпадений', () => {
    expect(findGlossMatches('はい。', [])).toEqual([])
    expect(findGlossMatches('はい。', [{ term: ' ', gloss: 'x' }])).toEqual([])
    expect(findGlossMatches('はい。', [{ term: 'いいえ', gloss: 'нет' }])).toEqual([])
  })
})
