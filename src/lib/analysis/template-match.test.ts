import { describe, expect, it, vi } from 'vitest'
import { detectTemplateCheck, detectTemplateMismatch } from './template-match'

const { entries } = vi.hoisted(() => {
  const makeEntry = (
    id: number,
    kinds: string[],
    extra: Record<string, unknown> = {},
  ) => ({
    id,
    kinds,
    variantIds: [id],
    common: true,
    usuallyKana: false,
    transitive: false,
    intransitive: false,
    misc: [],
    verbClass: null,
    adjectiveClass: null,
    ...extra,
  })

  const entries: Record<string, ReturnType<typeof makeEntry>> = {
    赤: makeEntry(1, ['noun']),
    赤い: makeEntry(2, ['adjective'], { adjectiveClass: 'i' }),
    青: makeEntry(3, ['noun', 'other']),
    青い: makeEntry(4, ['adjective'], { adjectiveClass: 'i' }),
    白: makeEntry(5, ['noun']),
    白い: makeEntry(6, ['adjective'], { adjectiveClass: 'i' }),
    黒: makeEntry(7, ['noun']),
    黒い: makeEntry(8, ['adjective'], { adjectiveClass: 'i' }),
    色: makeEntry(9, ['noun']),
    くもり: makeEntry(10, ['noun']),
    曇り: makeEntry(10, ['noun']),
    うららか: makeEntry(11, ['naAdjective'], {
      adjectiveClass: 'na',
      usuallyKana: true,
    }),
    かろやか: makeEntry(12, ['naAdjective'], { adjectiveClass: 'na' }),
    のどか: makeEntry(13, ['naAdjective'], {
      adjectiveClass: 'na',
      usuallyKana: true,
    }),
    はなし: makeEntry(14, ['noun']),
    話: makeEntry(14, ['noun']),
    食べる: makeEntry(15, ['verb'], {
      verbClass: 'ichidan',
      transitive: true,
    }),
    美しい: makeEntry(16, ['adjective'], { adjectiveClass: 'i' }),
    静か: makeEntry(17, ['naAdjective'], { adjectiveClass: 'na' }),
    きれい: makeEntry(18, ['naAdjective'], { adjectiveClass: 'na' }),
    さくら: makeEntry(19, ['noun'], { usuallyKana: true }),
    はし: makeEntry(20, ['noun']),
    こう: makeEntry(21, ['noun', 'verb', 'adverb', 'other'], {
      verbClass: 'mixed',
    }),
    これ: makeEntry(22, ['noun', 'adverb']),
    きちっと: makeEntry(23, ['verb', 'adverb']),
    勉強: makeEntry(24, ['noun', 'verb'], { verbClass: 'suru' }),
    水: makeEntry(25, ['noun']),
    日本: makeEntry(26, ['noun']),
    コーヒー: makeEntry(27, ['noun']),
  }

  return { entries }
})

vi.mock('./pos-dictionary', () => ({
  lookupDictionaryWord: async (word: string) => entries[word] ?? null,
}))

describe('detectTemplateCheck', () => {
  it('принимает слова, которые подходят к шаблону', async () => {
    const cases: [string, 'verb' | 'adjective'][] = [
      ['食べる', 'verb'],
      ['食べさせられた', 'verb'],
      ['美しい', 'adjective'],
      ['静か', 'adjective'],
      ['きれい', 'adjective'],
      ['うららか', 'adjective'],
      ['かろやか', 'adjective'],
      ['のどか', 'adjective'],
      ['赤い', 'adjective'],
      ['青い', 'adjective'],
      ['白い', 'adjective'],
      ['黒い', 'adjective'],
    ]

    for (const [word, template] of cases) {
      expect((await detectTemplateCheck(word, template)).status, word).toBe(
        'ok',
      )
    }
  })

  it('блокирует существительные в шаблоне прилагательного', async () => {
    const words = [
      '赤',
      '青',
      '白',
      '黒',
      '色',
      'くもり',
      '曇り',
      'はなし',
      '話',
      'さくら',
      'はし',
    ]

    for (const word of words) {
      const check = await detectTemplateCheck(word, 'adjective')
      expect(check.status, word).toBe('mismatch')
      if (check.status === 'mismatch') {
        expect(check.kinds, word).toContain('noun')
        expect(check.suggested, word).not.toBe('adjective')
      }
    }
  })

  it('блокирует глаголы и прилагательные в чужом шаблоне', async () => {
    expect(await detectTemplateCheck('食べた', 'adjective')).toMatchObject({
      status: 'mismatch',
      kind: 'verb',
      suggested: 'verb',
    })
    expect(await detectTemplateCheck('勉強します', 'adjective')).toMatchObject(
      {
        status: 'mismatch',
        kind: 'verb',
        suggested: 'verb',
      },
    )
    expect(await detectTemplateCheck('美しい', 'verb')).toMatchObject({
      status: 'mismatch',
      kind: 'adjective',
      suggested: 'adjective',
    })
    expect(await detectTemplateCheck('静か', 'verb')).toMatchObject({
      status: 'mismatch',
      kind: 'naAdjective',
      suggested: 'adjective',
    })
  })

  it('показывает несколько частей речи без одного ответа', async () => {
    const kou = await detectTemplateCheck('こう', 'adjective')
    expect(kou.status).toBe('ambiguous')
    if (kou.status === 'ambiguous') {
      expect(kou.kinds).toEqual(
        expect.arrayContaining(['noun', 'verb', 'adverb']),
      )
    }

    expect((await detectTemplateCheck('これ', 'adjective')).status).toBe(
      'ambiguous',
    )
    expect((await detectTemplateCheck('きちっと', 'adjective')).status).toBe(
      'ambiguous',
    )
  })

  it('возвращает unknown для слов вне словаря', async () => {
    expect((await detectTemplateCheck('ぱぱます', 'adjective')).status).toBe(
      'unknown',
    )
    expect(
      (await detectTemplateCheck('コーヒーを飲みます', 'adjective')).status,
    ).toBe('unknown')
  })

  it('не смешивает 白 с редким чтением しら', async () => {
    const check = await detectTemplateCheck('白', 'adjective')
    expect(check.status).toBe('mismatch')
    if (check.status === 'mismatch') {
      expect(check.kinds).toEqual(['noun'])
    }
  })

  it('оставляет проверку кандзи', async () => {
    expect(await detectTemplateCheck('山', 'kanji')).toEqual({
      status: 'ok',
      exact: true,
    })
    expect(await detectTemplateCheck('山田', 'kanji')).toEqual({
      status: 'kanjiCount',
      suggested: 'word',
    })
  })

  it('мягко предлагает шаблон для «Слова»', async () => {
    expect(await detectTemplateCheck('食べる', 'word')).toEqual({
      status: 'suggestion',
      kind: 'verb',
      suggested: 'verb',
    })
    expect(await detectTemplateCheck('美しい', 'word')).toEqual({
      status: 'suggestion',
      kind: 'adjective',
      suggested: 'adjective',
    })
    expect(await detectTemplateCheck('静か', 'word')).toEqual({
      status: 'suggestion',
      kind: 'naAdjective',
      suggested: 'adjective',
    })
  })

  it('не предлагает шаблон для существительных, неоднозначных и незнакомых слов', async () => {
    expect(await detectTemplateCheck('赤', 'word')).toEqual({
      status: 'ok',
      exact: false,
    })
    expect(await detectTemplateCheck('勉強', 'word')).toEqual({
      status: 'ok',
      exact: false,
    })
    expect(await detectTemplateCheck('こう', 'word')).toEqual({
      status: 'ok',
      exact: false,
    })
    expect(await detectTemplateCheck('きちっと', 'word')).toEqual({
      status: 'ok',
      exact: false,
    })
    expect(await detectTemplateCheck('ぱぱます', 'word')).toEqual({
      status: 'ok',
      exact: false,
    })
  })
})

describe('detectTemplateMismatch (совместимость)', () => {
  it('возвращает однозначные несоответствия', async () => {
    expect(await detectTemplateMismatch('食べた', 'adjective')).toEqual({
      reason: 'partOfSpeech',
      kind: 'verb',
      suggested: 'verb',
    })
    expect(await detectTemplateMismatch('水', 'verb')).toEqual({
      reason: 'partOfSpeech',
      kind: 'noun',
      suggested: 'kanji',
    })
  })

  it('не возвращает неоднозначные и неизвестные', async () => {
    expect(await detectTemplateMismatch('こう', 'adjective')).toBeNull()
    expect(await detectTemplateMismatch('これ', 'adjective')).toBeNull()
    expect(await detectTemplateMismatch('きちっと', 'adjective')).toBeNull()
    expect(await detectTemplateMismatch('ぱぱます', 'adjective')).toBeNull()
  })

  it('не трогает подходящие слова', async () => {
    expect(await detectTemplateMismatch('食べる', 'verb')).toBeNull()
    expect(await detectTemplateMismatch('美しい', 'adjective')).toBeNull()
  })

  it('проверяет кандзи', async () => {
    expect(await detectTemplateMismatch('山', 'kanji')).toBeNull()
    expect(await detectTemplateMismatch('山田', 'kanji')).toEqual({
      reason: 'kanjiCount',
      suggested: 'word',
    })
  })
})
