import { describe, expect, it } from 'vitest'
import { detectTemplateMismatch } from './template-match'

describe('detectTemplateMismatch', () => {
  it('не трогает слова, которые подходят к шаблону', async () => {
    expect(await detectTemplateMismatch('食べる', 'verb')).toBeNull()
    expect(await detectTemplateMismatch('食べさせられた', 'verb')).toBeNull()
    expect(await detectTemplateMismatch('美しい', 'adjective')).toBeNull()
    expect(await detectTemplateMismatch('静か', 'adjective')).toBeNull()
    expect(await detectTemplateMismatch('きれい', 'adjective')).toBeNull()
  })

  it('узнаёт наречие в шаблоне прилагательного', async () => {
    expect(await detectTemplateMismatch('きちっと', 'adjective')).toEqual({
      kind: 'adverb',
      suggested: 'word',
    })
  })

  it('предлагает глагол для глагольной формы в шаблоне прилагательного', async () => {
    expect(await detectTemplateMismatch('食べた', 'adjective')).toEqual({
      kind: 'verb',
      suggested: 'verb',
    })
    expect(await detectTemplateMismatch('勉強します', 'adjective')).toEqual({
      kind: 'verb',
      suggested: 'verb',
    })
  })

  it('предлагает прилагательное для прилагательного в шаблоне глагола', async () => {
    expect(await detectTemplateMismatch('美しい', 'verb')).toEqual({
      kind: 'adjective',
      suggested: 'adjective',
    })
    expect(await detectTemplateMismatch('静か', 'verb')).toEqual({
      kind: 'naAdjective',
      suggested: 'adjective',
    })
  })

  it('предлагает карточку-слово для существительного', async () => {
    expect(await detectTemplateMismatch('水', 'verb')).toEqual({
      kind: 'noun',
      suggested: 'word',
    })
  })

  it('не трогает неизвестные слова и фразы', async () => {
    expect(await detectTemplateMismatch('ぱぱます', 'adjective')).toBeNull()
    expect(
      await detectTemplateMismatch('コーヒーを飲みます', 'verb'),
    ).toBeNull()
  })
})
