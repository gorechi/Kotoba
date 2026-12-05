import type { QueueItem } from '../types'

/**
 * Возвращает очередь после оценки «Снова».
 * Последнюю карточку не дублирует: возвращать её в подход уже некуда.
 */
export function requeueAgain(
  queue: QueueItem[],
  pos: number,
  cardId: string,
): QueueItem[] {
  if (pos + 1 >= queue.length) return queue
  const at = Math.min(queue.length, pos + 4)
  return [
    ...queue.slice(0, at),
    { cardId, isNew: false },
    ...queue.slice(at),
  ]
}
