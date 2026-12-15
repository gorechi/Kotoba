import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyze } from './analyzer'
import {
  buildTextTokens,
  fallbackTextTokens,
  peekCachedTextTokens,
  TEXT_TOKENIZER_VERSION,
  tokenizeText,
  TOKENIZE_WORKER_THRESHOLD,
  type TextToken,
} from './text-tokens'

async function tokensOf(text: string): Promise<TextToken[]> {
  return buildTextTokens(await analyze(text), text)
}

function expectCoverage(text: string, tokens: TextToken[]) {
  expect(tokens.map((token) => token.surface).join('')).toBe(text)
  let cursor = 0
  for (const token of tokens) {
    expect(token.start).toBe(cursor)
    expect(token.end).toBe(token.start + token.surface.length)
    expect(text.slice(token.start, token.end)).toBe(token.surface)
    cursor = token.end
  }
  expect(cursor).toBe(text.length)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('buildTextTokens', () => {
  it('точно покрывает текст и сохраняет смещения пунктуации и переносов', async () => {
    const text = '  今日は食べた。\n「赤い」！'
    const tokens = await tokensOf(text)

    expectCoverage(text, tokens)
    expect(tokens.find((token) => token.surface === '今日')).toMatchObject({
      start: 2,
      end: 4,
      kind: 'word',
    })
    expect(tokens.find((token) => token.surface === '食べた')).toMatchObject({
      start: 5,
      end: 8,
      kind: 'word',
    })
    expect(tokens.find((token) => token.surface === '\n')).toMatchObject({
      kind: 'space',
      known: false,
    })
  })

  it('склеивает спрягаемую форму и не делает частицу отдельным словом', async () => {
    const tokens = await tokensOf('今日は食べた。')

    expect(tokens.map((token) => [token.surface, token.kind])).toEqual([
      ['今日', 'word'],
      ['は', 'particle'],
      ['食べた', 'word'],
      ['。', 'punctuation'],
    ])
    const word = tokens.find((token) => token.surface === '食べた')
    expect(word).toMatchObject({
      base: '食べる',
      reading: 'タベタ',
      pos: '動詞',
      start: 3,
      end: 6,
      known: true,
    })
  })

  it('сворачивает цепочку вспомогательных глаголов в одну словоформу', async () => {
    const [token] = await tokensOf('食べさせられた')

    expect(token).toMatchObject({
      surface: '食べさせられた',
      base: '食べる',
      reading: 'タベサセラレタ',
      pos: '動詞',
      kind: 'word',
      known: true,
    })
  })

  it('группирует глагол, прилагательное, связку и する-глагол', async () => {
    const progressive = await tokensOf('食べています')
    expect(progressive).toHaveLength(1)
    expect(progressive[0]).toMatchObject({
      surface: '食べています',
      base: '食べる',
      kind: 'word',
    })

    const past = await tokensOf('行きました')
    expect(past).toHaveLength(1)
    expect(past[0]).toMatchObject({ surface: '行きました', base: '行く' })

    const copula = await tokensOf('学生でした')
    expect(copula).toHaveLength(1)
    expect(copula[0]).toMatchObject({ surface: '学生でした', base: '学生' })

    const suru = await tokensOf('勉強します')
    expect(suru).toHaveLength(1)
    expect(suru[0]).toMatchObject({
      surface: '勉強します',
      base: '勉強する',
      pos: '動詞',
    })

    const conditional = await tokensOf('食べれば')
    expect(conditional).toHaveLength(1)
    expect(conditional[0]).toMatchObject({ surface: '食べれば', base: '食べる' })

    const nagara = await tokensOf('食べながら')
    expect(nagara).toHaveLength(1)
    expect(nagara[0]).toMatchObject({ surface: '食べながら', base: '食べる' })

  })

  it('не приклеивает к слову частицы-связки и служебные существительные', async () => {
    expect((await tokensOf('行くから')).map((token) => [token.surface, token.kind])).toEqual([
      ['行く', 'word'],
      ['から', 'particle'],
    ])
    expect((await tokensOf('行くこと')).map((token) => [token.surface, token.kind])).toEqual([
      ['行く', 'word'],
      ['こと', 'auxiliary'],
    ])
    expect((await tokensOf('行くんだ')).map((token) => [token.surface, token.kind])).toEqual([
      ['行く', 'word'],
      ['ん', 'auxiliary'],
      ['だ', 'auxiliary'],
    ])

    const copula = await tokensOf('行くでしょう')
    expect(copula).toHaveLength(1)
    expect(copula[0]).toMatchObject({
      surface: '行くでしょう',
      base: '行く',
      kind: 'word',
    })
  })

  it('присоединяет словообразовательный суффикс, но не падежный で', async () => {
    const suffix = await tokensOf('田中さん')
    expect(suffix).toEqual([
      expect.objectContaining({
        surface: '田中さん',
        base: '田中',
        kind: 'word',
      }),
    ])

    const compound = await tokensOf('工事中で、')
    expect(compound.map((token) => [token.surface, token.kind])).toEqual([
      ['工事中', 'word'],
      ['で', 'auxiliary'],
      ['、', 'punctuation'],
    ])

    const place = await tokensOf('駅で待つ')
    expect(place.map((token) => [token.surface, token.kind])).toEqual([
      ['駅', 'word'],
      ['で', 'particle'],
      ['待つ', 'word'],
    ])
  })

  it('оставляет неизвестное слово кликабельным, но без леммы и части речи', async () => {
    const tokens = await tokensOf('XYZ')

    expect(tokens).toHaveLength(1)
    expect(tokens[0]).toMatchObject({
      surface: 'XYZ',
      kind: 'word',
      known: false,
      start: 0,
      end: 3,
    })
    expect(tokens[0].base).toBeUndefined()
    expect(tokens[0].pos).toBeUndefined()
  })

  it('не делает пробелы и знаки кликабельными', async () => {
    const text = 'はい、いいえ。'
    const tokens = await tokensOf(text)

    expectCoverage(text, tokens)
    expect(
      tokens.filter((token) => token.kind === 'word').map((token) => token.surface),
    ).toEqual(['はい', 'いいえ'])
    expect(
      tokens
        .filter((token) => token.kind !== 'word')
        .every((token) => token.kind === 'punctuation'),
    ).toBe(true)
  })
})

describe('fallbackTextTokens', () => {
  it('сохраняет полное покрытие и пробелы без анализатора', () => {
    const text = '  今日は、OK！\n'
    const tokens = fallbackTextTokens(text)

    expectCoverage(text, tokens)
    expect(tokens.some((token) => token.kind === 'space')).toBe(true)
    expect(
      tokens
        .filter((token) => token.kind === 'word')
        .every((token) => token.known === false),
    ).toBe(true)
  })
})

describe('tokenizeText', () => {
  it('кэширует результат по тексту и версии', async () => {
    const text = '今日は食べた。'
    expect(TEXT_TOKENIZER_VERSION).toBeGreaterThan(0)

    const first = await tokenizeText(text)
    expect(peekCachedTextTokens(text)).toBe(first)
    const second = await tokenizeText(text)
    expect(second).toBe(first)
    expectCoverage(text, first)
  })

  it('разбирает длинный текст без потери смещений', async () => {
    const text = '今日は良い天気でした。'.repeat(250)
    expect(text.length).toBeGreaterThan(TOKENIZE_WORKER_THRESHOLD)

    const tokens = await tokenizeText(text)
    expectCoverage(text, tokens)
    expect(tokens.filter((token) => token.kind === 'word').length).toBeGreaterThan(
      250,
    )
  })

  it('отправляет длинный текст в Web Worker, если он доступен', async () => {
    const posted: Array<{ id: number; text: string }> = []
    class FakeWorker {
      onmessage: ((event: MessageEvent) => void) | null = null
      onerror: (() => void) | null = null
      postMessage(message: { id: number; text: string }) {
        posted.push(message)
        queueMicrotask(() => {
          this.onmessage?.({
            data: {
              id: message.id,
              tokens: fallbackTextTokens(message.text),
            },
          } as MessageEvent)
        })
      }
      terminate() {}
    }
    vi.stubGlobal('Worker', FakeWorker)
    const text = `${'あ'.repeat(TOKENIZE_WORKER_THRESHOLD)}長い文章`
    const tokens = await tokenizeText(text)

    expect(posted).toHaveLength(1)
    expect(posted[0].text).toBe(text)
    expectCoverage(text, tokens)
  })
})
