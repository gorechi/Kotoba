import { describe, expect, it } from 'vitest'
import { addText, createTextDocument, setSentenceTranslation } from './texts'
import { makeCard, makeData, makeDeck } from '../test/factories'

describe('createTextDocument', () => {
  it('обрезает внешние пробелы и сохраняет дату', () => {
    const text = createTextDocument('  Название ', '  Текст  ', 123)
    expect(text.id).toMatch(/^text-/)
    expect(text.title).toBe('Название')
    expect(text.body).toBe('Текст')
    expect(text.createdAt).toBe(123)
  })
})

describe('addText', () => {
  it('добавляет текст в начало библиотеки', () => {
    const old = createTextDocument('Старый', 'Текст', 1)
    const data = makeData({ texts: [old] })

    const next = addText(data, 'Новый', 'Другой текст', 2)

    expect(next.texts).toHaveLength(2)
    expect(next.texts[0]).toMatchObject({ title: 'Новый', body: 'Другой текст' })
    expect(next.texts[1]).toBe(old)
  })

  it('сразу связывает текст с существующими карточками', () => {
    const card = makeCard({ id: 'card-1', front: 'はい' })
    const data = makeData({ cards: [card] })

    const next = addText(data, 'Приветствие', 'はい、はい', 2)

    expect(next.texts[0].marks).toEqual([
      { start: 0, end: 2, cardIds: ['card-1'] },
      { start: 3, end: 5, cardIds: ['card-1'] },
    ])
  })

  it('не связывает текст со стандартными азбуками', () => {
    const deck = makeDeck({ id: 'hiragana', builtin: true, kind: 'kana' })
    const card = makeCard({ id: 'hira', deckId: 'hiragana', front: 'はい' })
    const data = makeData({ decks: [deck], cards: [card] })

    const next = addText(data, 'Приветствие', 'はい', 2)

    expect(next.texts[0].marks).toEqual([])
  })
})

describe('setSentenceTranslation', () => {
  it('добавляет и заменяет перевод предложения', () => {
    const text = createTextDocument('Текст', 'はい。いいえ。', 1)
    const data = makeData({ texts: [text] })

    const added = setSentenceTranslation(data, text.id, 0, 3, ' Да. ')
    expect(added.texts[0].translations).toEqual([
      { start: 0, end: 3, text: 'Да.' },
    ])

    const replaced = setSentenceTranslation(added, text.id, 0, 3, 'Ага.')
    expect(replaced.texts[0].translations).toEqual([
      { start: 0, end: 3, text: 'Ага.' },
    ])
  })

  it('удаляет перевод, если оставить поле пустым', () => {
    const text = createTextDocument('Текст', 'はい。', 1, [], [
      { start: 0, end: 3, text: 'Да.' },
    ])
    const data = makeData({ texts: [text] })

    const next = setSentenceTranslation(data, text.id, 0, 3, '   ')

    expect(next.texts[0].translations).toEqual([])
  })
})
