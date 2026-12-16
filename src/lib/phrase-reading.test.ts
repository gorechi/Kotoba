import { describe, expect, it } from 'vitest'
import { phraseReadingKana } from './phrase-reading'

describe('phraseReadingKana', () => {
  it('собирает чтение фразы из чтений токенов', async () => {
    expect(await phraseReadingKana('お疲れ様です')).toBe('おつかれさまです')
  })

  it('не включает знаки препинания в чтение', async () => {
    expect(
      await phraseReadingKana('すみません、もう一度お願いできますか。'),
    ).toBe('すみませんもういちどおねがいできますか')
  })

  it('возвращает пустую строку для пустого ввода', async () => {
    expect(await phraseReadingKana('   ')).toBe('')
  })
})
