import { describe, expect, it } from 'vitest'
import {
  addText,
  createTextDocument,
  setSentenceTranslation,
  updateText,
} from './texts'
import { splitSentences } from './sentences'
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

  it('сохраняет источник и создаёт историю', () => {
    const data = makeData()

    const next = addText(data, 'Текст', 'はい。', 2, {
      source: ' https://example.com ',
      newStoryTitle: ' История ',
    })

    expect(next.stories).toHaveLength(1)
    expect(next.stories[0].title).toBe('История')
    expect(next.texts[0].source).toBe('https://example.com')
    expect(next.texts[0].storyId).toBe(next.stories[0].id)
  })

  it('использует существующую историю с тем же названием', () => {
    const story = { id: 'story-1', title: 'История', createdAt: 1 }
    const data = makeData({ stories: [story] })

    const next = addText(data, 'Текст', 'はい。', 2, {
      newStoryTitle: 'История',
    })

    expect(next.stories).toEqual([story])
    expect(next.texts[0].storyId).toBe('story-1')
  })

  it('не связывает текст со стандартными азбуками', () => {
    const deck = makeDeck({ id: 'hiragana', builtin: true, defaultTemplate: 'kana' })
    const card = makeCard({ id: 'hira', deckId: 'hiragana', front: 'はい' })
    const data = makeData({ decks: [deck], cards: [card] })

    const next = addText(data, 'Приветствие', 'はい', 2)

    expect(next.texts[0].marks).toEqual([])
  })
})

describe('updateText', () => {
  it('меняет название, источник и историю, сохраняя пометки и переводы', () => {
    const text = createTextDocument(
      'Старый',
      'はい。',
      1,
      [{ start: 0, end: 2, cardIds: ['card-1'] }],
      [{ start: 0, end: 3, text: 'Да.' }],
    )
    const data = makeData({ texts: [text] })

    const next = updateText(data, text.id, {
      title: 'Новый',
      body: 'はい。',
      source: 'https://example.com',
      newStoryTitle: 'История',
    })

    expect(next.texts[0]).toMatchObject({
      title: 'Новый',
      source: 'https://example.com',
      storyId: next.stories[0].id,
    })
    expect(next.texts[0].marks).toEqual(text.marks)
    expect(next.texts[0].translations).toEqual(text.translations)
  })

  it('пересобирает пометки и переносит переводы при изменении тела', () => {
    const card = makeCard({ id: 'card-1', front: 'はい' })
    const text = createTextDocument(
      'Текст',
      'はい。いいえ。',
      1,
      [],
      [
        { start: 0, end: 3, text: 'Да.' },
        { start: 3, end: 7, text: 'Нет.' },
      ],
    )
    const data = makeData({ cards: [card], texts: [text] })
    const body = 'Новое предложение。はい。いいえ。'

    const next = updateText(data, text.id, { title: 'Текст', body })
    const updated = next.texts[0]
    const sentences = splitSentences(body)

    expect(updated.marks).toEqual([
      {
        start: sentences.find((sentence) => sentence.text === 'はい。')!.start,
        end: sentences.find((sentence) => sentence.text === 'はい。')!.start + 2,
        cardIds: ['card-1'],
      },
    ])
    expect(updated.translations).toEqual([
      {
        start: sentences.find((sentence) => sentence.text === 'はい。')!.start,
        end: sentences.find((sentence) => sentence.text === 'はい。')!.end,
        text: 'Да.',
      },
      {
        start: sentences.find((sentence) => sentence.text === 'いいえ。')!.start,
        end: sentences.find((sentence) => sentence.text === 'いいえ。')!.end,
        text: 'Нет.',
      },
    ])
  })

  it('удаляет пометки исчезнувших фрагментов при изменении тела', () => {
    const text = {
      ...createTextDocument('Текст', 'リョウとアキ。', 1),
      glosses: [
        { term: 'リョ', gloss: 'Рё' },
        { term: 'アキ', gloss: 'Аки' },
      ],
    }
    const data = makeData({ texts: [text] })

    const next = updateText(data, text.id, { title: 'Текст', body: 'リョウ。' })

    expect(next.texts[0].glosses).toEqual([{ term: 'リョ', gloss: 'Рё' }])
  })

  it('теряет перевод только изменённого предложения', () => {
    const text = createTextDocument(
      'Текст',
      'はい。いいえ。',
      1,
      [],
      [
        { start: 0, end: 3, text: 'Да.' },
        { start: 3, end: 7, text: 'Нет.' },
      ],
    )
    const data = makeData({ texts: [text] })
    const body = 'はい。さようなら。'

    const next = updateText(data, text.id, { title: 'Текст', body })
    const sentences = splitSentences(body)
    const first = sentences.find((sentence) => sentence.text === 'はい。')!

    expect(next.texts[0].translations).toEqual([
      { start: first.start, end: first.end, text: 'Да.' },
    ])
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
