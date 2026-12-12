import { describe, expect, it } from 'vitest'
import { cardFormBase, cardSurfaces } from './card-display'
import { makeCard } from '../test/factories'

const both = makeCard({
  template: 'word',
  front: '病気',
  kanaForm: 'びょうき',
  kanjiForm: '病気',
})
const kanaOnly = makeCard({
  template: 'word',
  front: 'びょうき',
  kanaForm: 'びょうき',
})
const kanjiOnly = makeCard({
  template: 'word',
  front: '病気',
  kanjiForm: '病気',
})

describe('cardSurfaces', () => {
  it('показывает кану, кандзи или обе формы', () => {
    expect(cardSurfaces(both, 'kana')).toEqual({ primary: 'びょうき' })
    expect(cardSurfaces(both, 'kanji')).toEqual({ primary: '病気' })
    expect(cardSurfaces(both, 'both')).toEqual({
      primary: '病気',
      secondary: 'びょうき',
    })
  })

  it('подставляет доступную форму', () => {
    expect(cardSurfaces(kanaOnly, 'kanji')).toEqual({ primary: 'びょうき' })
    expect(cardSurfaces(kanjiOnly, 'kana')).toEqual({ primary: '病気' })
    expect(cardSurfaces(kanaOnly, 'both')).toEqual({ primary: 'びょうき' })
    expect(cardSurfaces(kanjiOnly, 'both')).toEqual({ primary: '病気' })
  })

  it('не трогает системную кану и кандзи-карточки', () => {
    expect(
      cardSurfaces(makeCard({ template: 'kana', front: 'あ' }), 'kanji'),
    ).toEqual({ primary: 'あ' })
    expect(
      cardSurfaces(makeCard({ template: 'kanji', front: '水' }), 'kana'),
    ).toEqual({ primary: '水' })
  })
})

describe('cardFormBase', () => {
  it('выбирает основу формы по письменности', () => {
    expect(cardFormBase(both, 'kana')).toBe('びょうき')
    expect(cardFormBase(both, 'kanji')).toBe('病気')
    expect(cardFormBase(both, 'both')).toBe('病気')
    expect(cardFormBase(kanaOnly, 'kanji')).toBe('びょうき')
  })
})
