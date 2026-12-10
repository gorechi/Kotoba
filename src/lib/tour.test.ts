import { describe, expect, it } from 'vitest'
import { messages as en } from '../locales/ui/en'
import { TOUR_STEPS, TOUR_TOTAL } from './tour'

describe('маршрут тура', () => {
  it('ведёт по всем разделам меню по порядку', () => {
    expect(TOUR_STEPS.map((step) => step.nav)).toEqual([
      'home',
      'decks',
      'cards',
      'problems',
      'kanamap',
      'stats',
      'data',
      'settings',
      'help',
    ])
  })

  it('включает приветствие и финальный экран в общее число шагов', () => {
    expect(TOUR_TOTAL).toBe(TOUR_STEPS.length + 1)
    expect(TOUR_TOTAL).toBe(10)
  })

  it('содержит заголовок и текст для каждого шага', () => {
    for (const step of TOUR_STEPS) {
      expect(step.titleKey).toMatch(/^tour\./)
      expect(step.textKey).toMatch(/^tour\./)
      expect(en[step.titleKey]).toBeTruthy()
      expect(en[step.textKey]).toBeTruthy()
    }
  })
})
