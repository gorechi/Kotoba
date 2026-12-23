import { describe, expect, it } from 'vitest'
import { deckToRemember, resolveContinueDeck } from './last-deck'
import { makeCard, makeDeck } from '../test/factories'

const deck = makeDeck({ id: 'deck-1', name: 'Слова' })
const card = makeCard({ id: 'card-1', deckId: 'deck-1' })

describe('resolveContinueDeck', () => {
  it('возвращает существующую непустую колоду', () => {
    expect(resolveContinueDeck([card], [deck], 'deck-1')).toBe(deck)
  })

  it('не показывает удалённую или неизвестную колоду', () => {
    expect(resolveContinueDeck([card], [deck], 'missing')).toBeUndefined()
    expect(resolveContinueDeck([card], [], 'deck-1')).toBeUndefined()
  })

  it('не показывает пустую колоду и пустой id', () => {
    expect(resolveContinueDeck([], [deck], 'deck-1')).toBeUndefined()
    expect(resolveContinueDeck([card], [deck], undefined)).toBeUndefined()
    expect(resolveContinueDeck([card], [deck], '')).toBeUndefined()
  })

  it('запоминает только существующую конкретную колоду', () => {
    expect(deckToRemember('deck-1', [deck])).toBe('deck-1')
    expect(deckToRemember('all', [deck])).toBeUndefined()
    expect(deckToRemember('missing', [deck])).toBeUndefined()
  })
})
