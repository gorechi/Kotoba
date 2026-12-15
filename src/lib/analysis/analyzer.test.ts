import { describe, expect, it } from 'vitest'
import { analyze, analyzeWord } from './analyzer'

describe('analyze', () => {
  it('возвращает нормализованные токены и смещения', async () => {
    const tokens = await analyze('いただきます')

    expect(tokens).toHaveLength(2)
    expect(tokens[0]).toMatchObject({
      surface: 'いただき',
      base: 'いただく',
      pos: '動詞',
      start: 0,
      end: 4,
      known: true,
    })
    expect(tokens[1]).toMatchObject({
      surface: 'ます',
      base: 'ます',
      pos: '助動詞',
      start: 4,
      end: 6,
    })
  })

  it('различает и- и на-прилагательные', async () => {
    expect(await analyzeWord('美しい')).toMatchObject({
      base: '美しい',
      pos: '形容詞',
    })
    expect(await analyzeWord('静か')).toMatchObject({
      base: '静か',
      pos: '名詞',
      posDetail1: '形容動詞語幹',
    })
  })

  it('сохраняет смещения исходного текста', async () => {
    const tokens = await analyze('  いただきます')
    const verb = tokens.find((token) => token.pos === '動詞')
    expect(verb?.start).toBe(2)
    expect(verb?.end).toBe(6)
  })

  it('не разбирает пустую строку', async () => {
    expect(await analyze('   ')).toEqual([])
  })

  it('сохраняет UTF-16-смещения после эмодзи', async () => {
    const tokens = await analyze('😀食べた')
    const verb = tokens.find((token) => token.surface === '食べ')

    expect(verb).toMatchObject({ start: 2, end: 4 })
    expect(tokens.at(-1)).toMatchObject({ surface: 'た', start: 4, end: 5 })
  })
})
