import { describe, expect, it } from 'vitest'
import { phraseReadingKana } from './phrase-reading'

describe('phraseReadingKana', () => {
  it('собирает чтение фразы из чтений токенов', async () => {
    expect(await phraseReadingKana('お疲れ様です')).toBe('おつかれさま です')
  })

  it('разделяет слова пробелами и не включает знаки препинания', async () => {
    expect(
      await phraseReadingKana('すみません、もう一度お願いできますか。'),
    ).toBe('すみません もういちど おねがい できます か')
  })

  it('пишет окончания глаголов слитно со словом', async () => {
    expect(await phraseReadingKana('コーヒーを飲みます')).toBe(
      'こーひー を のみます',
    )
  })

  it('приклеивает суффиксы и соединительные частицы', async () => {
    expect(await phraseReadingKana('田中さんの食べてみます')).toBe(
      'たなかさん の たべて みます',
    )
  })

  it('возвращает пустую строку для пустого ввода', async () => {
    expect(await phraseReadingKana('   ')).toBe('')
  })
})
