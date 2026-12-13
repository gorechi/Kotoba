import { describe, expect, it } from 'vitest'
import { canEditCard, isProtectedCard, moveCards } from './card-ops'
import { makeCard, makeData, makeDeck } from '../test/factories'

function setup() {
  const normal = makeDeck({ id: 'deck-1' })
  const target = makeDeck({ id: 'deck-2', name: 'Цель' })
  const system = makeDeck({
    id: 'system',
    name: 'Система',
    builtin: true,
    system: true,
    defaultTemplate: 'kana',
  })
  const card = makeCard({ id: 'card-1', deckId: 'deck-1', front: 'ねこ' })
  const targetCard = makeCard({
    id: 'card-2',
    deckId: 'deck-2',
    front: 'いぬ',
    order: 5,
  })
  const protectedCard = makeCard({
    id: 'card-kana',
    deckId: 'system',
    template: 'kana',
    front: 'あ',
  })
  return {
    normal,
    target,
    system,
    card,
    targetCard,
    protectedCard,
    data: makeData({
      decks: [normal, target, system],
      cards: [card, targetCard, protectedCard],
    }),
  }
}

describe('card-ops', () => {
  it('переносит карточки в целевую колоду в конец очереди', () => {
    const { data, card, target } = setup()
    const result = moveCards(data, [card.id], target.id)

    expect(result.moved).toBe(1)
    const moved = result.data.cards.find((item) => item.id === card.id)
    expect(moved?.deckId).toBe(target.id)
    expect(moved?.order).toBe(6)
    expect(result.data.cards.find((item) => item.id === 'card-2')?.order).toBe(5)
  })

  it('не переносит в защищённую колоду', () => {
    const { data, card, system } = setup()
    expect(moveCards(data, [card.id], system.id).data).toBe(data)
  })

  it('не трогает защищённые карточки', () => {
    const { data, protectedCard, target } = setup()
    expect(moveCards(data, [protectedCard.id], target.id).data).toBe(data)
  })

  it('ничего не делает для той же колоды и неизвестных карточек', () => {
    const { data, targetCard, target } = setup()
    expect(moveCards(data, [targetCard.id], target.id).data).toBe(data)
    expect(moveCards(data, ['missing'], target.id).data).toBe(data)
  })

  it('разрешает правку только в незащищённой колоде', () => {
    const { normal, system, card, protectedCard } = setup()
    expect(isProtectedCard(card, normal)).toBe(false)
    expect(canEditCard(card, normal)).toBe(true)
    expect(isProtectedCard(protectedCard, system)).toBe(true)
    expect(canEditCard(protectedCard, system)).toBe(false)
    expect(canEditCard(card, undefined)).toBe(false)
  })
})
