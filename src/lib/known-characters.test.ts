import { describe, expect, it } from 'vitest'
import {
  buildKnownCharacterIndex,
  cardCharacters,
  hasOnlyKnownCharacters,
  hasUnknownKanji,
  isCharacterKnown,
} from './known-characters'
import { makeCard, makeSrs } from '../test/factories'
import type { Card } from '../types'

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime()
const DAY = 86_400_000

function learnedCard(front: string, patch: Partial<Card> = {}) {
  return makeCard({
    front,
    template: 'kana',
    srs: makeSrs({
      introduced: true,
      due: NOW + DAY,
      interval: 10,
      lastRating: 'easy',
    }),
    ...patch,
  })
}

describe('cardCharacters', () => {
  it('разбирает кану и кандзи в написании', () => {
    expect(cardCharacters('ねこ')).toEqual(['ね', 'こ'])
    expect(cardCharacters('食べる')).toEqual(['食', 'べ', 'る'])
    expect(cardCharacters('猫')).toEqual(['猫'])
  })

  it('не требует отдельных карточек для мелких знаков и знака удлинения', () => {
    expect(cardCharacters('きゃく')).toEqual(['き', 'く'])
    expect(cardCharacters('コーヒー')).toEqual(['コ', 'ヒ'])
    expect(cardCharacters('がっこう')).toEqual(['が', 'こ', 'う'])
  })

  it('игнорирует пунктуацию, латиницу и знак повтора', () => {
    expect(cardCharacters('ねこ！ abc')).toEqual(['ね', 'こ'])
    expect(cardCharacters('人々')).toEqual(['人'])
    expect(cardCharacters('abc')).toEqual([])
  })
})

describe('hasOnlyKnownCharacters', () => {
  const cards = [
    learnedCard('ね'),
    learnedCard('こ'),
    learnedCard('猫', { template: 'kanji' }),
    learnedCard('学', { template: 'kanji' }),
    learnedCard('校', { template: 'kanji' }),
    makeCard({
      front: 'ん',
      template: 'kana',
      srs: makeSrs({ introduced: true, due: NOW + DAY, interval: 10, lastRating: 'good' }),
    }),
    makeCard({
      front: '犬',
      template: 'kanji',
      srs: makeSrs({ introduced: true, due: NOW + DAY, interval: 10, lastRating: 'good' }),
    }),
    makeCard({ front: 'み', template: 'kana' }),
  ]
  const index = buildKnownCharacterIndex(cards, NOW)

  const isKnown = (front: string) =>
    hasOnlyKnownCharacters(makeCard({ front, template: 'word' }), index)

  it('пропускает слово только из изученных знаков', () => {
    expect(isKnown('ねこ')).toBe(true)
    expect(isKnown('猫')).toBe(true)
    expect(isKnown('猫ね')).toBe(true)
  })

  it('не пропускает слово с неизученным знаком', () => {
    expect(isKnown('ねん')).toBe(false)
    expect(isKnown('犬')).toBe(false)
    expect(isKnown('み')).toBe(false)
  })

  it('не пропускает слово со знаком, для которого нет карточки', () => {
    expect(isKnown('ねを')).toBe(false)
  })

  it('не пропускает карточки без японских знаков', () => {
    expect(isKnown('ABC')).toBe(false)
  })
})

describe('isCharacterKnown', () => {
  it('просроченный знак не считается изученным', () => {
    const card = learnedCard('あ', {
      srs: makeSrs({
        introduced: true,
        due: NOW - 1,
        interval: 10,
        lastRating: 'easy',
      }),
    })
    const index = buildKnownCharacterIndex([card], NOW)
    expect(isCharacterKnown('あ', index)).toBe(false)
  })

  it('старая карточка без оценки определяется по интервалу', () => {
    const learned = makeCard({
      front: 'い',
      template: 'kana',
      srs: makeSrs({ introduced: true, due: NOW + DAY, interval: 4 }),
    })
    const due = makeCard({
      front: 'う',
      template: 'kana',
      srs: makeSrs({ introduced: true, due: NOW + DAY, interval: 0.5 }),
    })
    const index = buildKnownCharacterIndex([learned, due], NOW)

    expect(isCharacterKnown('い', index)).toBe(true)
    expect(isCharacterKnown('う', index)).toBe(false)
  })

  it('считает знак изученным, если изучена хотя бы одна его карточка', () => {
    const cards = [
      learnedCard('え', { id: 'learned' }),
      makeCard({ id: 'new', front: 'え', template: 'kana' }),
    ]
    const index = buildKnownCharacterIndex(cards, NOW)
    expect(isCharacterKnown('え', index)).toBe(true)
  })
})

describe('hasUnknownKanji', () => {
  const index = buildKnownCharacterIndex(
    [
      learnedCard('食', { template: 'kanji' }),
      learnedCard('学', { template: 'kanji' }),
      learnedCard('生', { template: 'kanji' }),
      learnedCard('校', { template: 'kanji' }),
    ],
    NOW,
  )

  it('находит неизученный кандзи среди изученных', () => {
    expect(hasUnknownKanji('食べ物', index)).toBe(true)
    expect(hasUnknownKanji('学生', index)).toBe(false)
  })

  it('не считает кану и служебные знаки неизученными кандзи', () => {
    expect(hasUnknownKanji('たべる', index)).toBe(false)
    expect(hasUnknownKanji('人々', index)).toBe(true)
    expect(hasUnknownKanji('々', index)).toBe(false)
  })
})
