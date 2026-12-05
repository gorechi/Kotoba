import { describe, expect, it } from 'vitest'
import { requeueAgain } from './session-queue'

const item = (cardId: string) => ({ cardId, isNew: false })

describe('requeueAgain', () => {
  it('не дублирует единственную карточку', () => {
    const queue = [item('a')]
    expect(requeueAgain(queue, 0, 'a')).toBe(queue)
  })

  it('не дублирует последнюю карточку', () => {
    const queue = [item('a'), item('b')]
    expect(requeueAgain(queue, 1, 'b')).toBe(queue)
  })

  it('возвращает карточку через несколько позиций', () => {
    const queue = [item('a'), item('b'), item('c'), item('d'), item('e')]
    const next = requeueAgain(queue, 0, 'a')
    expect(next.map((entry) => entry.cardId)).toEqual([
      'a',
      'b',
      'c',
      'd',
      'a',
      'e',
    ])
  })

  it('ставит карточку в конец, если других карточек мало', () => {
    const queue = [item('a'), item('b')]
    const next = requeueAgain(queue, 0, 'a')
    expect(next.map((entry) => entry.cardId)).toEqual(['a', 'b', 'a'])
  })
})
