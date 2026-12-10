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
      reason: 'partOfSpeech',
      kind: 'adverb',
      suggested: 'kana',
    })
  })

  it('предлагает глагол для глагольной формы в шаблоне прилагательного', async () => {
    expect(await detectTemplateMismatch('食べた', 'adjective')).toEqual({
      reason: 'partOfSpeech',
      kind: 'verb',
      suggested: 'verb',
    })
    expect(await detectTemplateMismatch('勉強します', 'adjective')).toEqual({
      reason: 'partOfSpeech',
      kind: 'verb',
      suggested: 'verb',
    })
  })

  it('предлагает прилагательное для прилагательного в шаблоне глагола', async () => {
    expect(await detectTemplateMismatch('美しい', 'verb')).toEqual({
      reason: 'partOfSpeech',
      kind: 'adjective',
      suggested: 'adjective',
    })
    expect(await detectTemplateMismatch('静か', 'verb')).toEqual({
      reason: 'partOfSpeech',
      kind: 'naAdjective',
      suggested: 'adjective',
    })
  })

  it('выбирает шаблон по написанию для остальных слов', async () => {
    expect(await detectTemplateMismatch('水', 'verb')).toEqual({
      reason: 'partOfSpeech',
      kind: 'noun',
      suggested: 'kanji',
    })
    expect(await detectTemplateMismatch('日本', 'verb')).toEqual({
      reason: 'partOfSpeech',
      kind: 'noun',
      suggested: 'word',
    })
    expect(await detectTemplateMismatch('これ', 'adjective')).toEqual({
      reason: 'partOfSpeech',
      kind: 'noun',
      suggested: 'kana',
    })
    expect(await detectTemplateMismatch('コーヒー', 'verb')).toEqual({
      reason: 'partOfSpeech',
      kind: 'noun',
      suggested: 'kana',
    })
  })

  it('проверяет, что в шаблоне кандзи ровно один иероглиф', async () => {
    expect(await detectTemplateMismatch('山', 'kanji')).toBeNull()
    expect(await detectTemplateMismatch(' 山 ', 'kanji')).toBeNull()
    expect(await detectTemplateMismatch('', 'kanji')).toBeNull()
    expect(await detectTemplateMismatch('山田', 'kanji')).toEqual({
      reason: 'kanjiCount',
      suggested: 'word',
    })
    expect(await detectTemplateMismatch('食べる', 'kanji')).toEqual({
      reason: 'kanjiCount',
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
