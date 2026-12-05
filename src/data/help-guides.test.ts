import { describe, expect, it } from 'vitest'
import { HELP_GUIDES, type HelpText } from './help-guides'
import { HELP_ES } from './help-guides.es'

function collectTexts(): Array<{ guide: string; field: string; text: HelpText }> {
  const result: Array<{ guide: string; field: string; text: HelpText }> = []
  for (const guide of HELP_GUIDES) {
    const add = (field: string, text: HelpText) =>
      result.push({ guide: guide.id, field, text })
    add('title', guide.title)
    add('description', guide.description)
    add('time', guide.time)
    add('intro', guide.intro)
    guide.steps.forEach((step, index) => {
      add(`step ${index + 1} title`, step.title)
      add(`step ${index + 1} text`, step.text)
      if (step.tip) add(`step ${index + 1} tip`, step.tip)
    })
    if (guide.note) {
      add('note title', guide.note.title)
      add('note text', guide.note.text)
    }
    if (guide.target) add('target label', guide.target.label)
  }
  return result
}

describe('help guides', () => {
  it('использует уникальные id', () => {
    const ids = HELP_GUIDES.map((guide) => guide.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('у каждой инструкции есть шаги и заполненные тексты', () => {
    for (const guide of HELP_GUIDES) {
      expect(guide.steps.length).toBeGreaterThan(0)
      expect(guide.title.ru.trim()).toBeTruthy()
      expect(guide.title.en.trim()).toBeTruthy()
    }
  })

  it('переводит все строки помощи на испанский', () => {
    const missing = collectTexts()
      .filter(({ text }) => !(text.en in HELP_ES))
      .map(({ guide, field, text }) => `${guide}: ${field}: ${text.en}`)
    expect(missing).toEqual([])
  })
})
