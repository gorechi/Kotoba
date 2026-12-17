import { describe, expect, it } from 'vitest'
import { makeCard } from '../test/factories'
import {
  findPhraseCardDuplicates,
  normalizePhraseText,
} from './phrase-card'

describe('phrase-card', () => {
  it('нормализует пробелы, кавычки и конечную пунктуацию', () => {
    expect(normalizePhraseText('  「すみません。  もう一度」 ')).toBe(
      'すみません。 もう一度',
    )
    expect(normalizePhraseText('お疲れ様です。')).toBe('お疲れ様です')
  })

  it('ищет дубли только среди карточек-фраз по нормализованной записи', () => {
    const phrase = makeCard({
      id: 'phrase-1',
      template: 'phrase',
      front: 'お疲れ様です',
    })
    const word = makeCard({
      id: 'word-1',
      template: 'word',
      front: 'お疲れ様です',
    })

    expect(
      findPhraseCardDuplicates([phrase, word], '「お疲れ様です。」').map(
        (card) => card.id,
      ),
    ).toEqual(['phrase-1'])
  })
})
