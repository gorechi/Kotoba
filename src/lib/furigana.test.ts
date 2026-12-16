import { describe, expect, it } from 'vitest'
import { makeCard } from '../test/factories'
import {
  buildFurigana,
  furiganaReadingForCard,
  furiganaReadingForToken,
  furiganaVisible,
} from './furigana'
import type { TextToken } from './analysis/text-tokens'

describe('buildFurigana', () => {
  it('раскладывает чтение по кандзи и окуригане', () => {
    expect(buildFurigana('食べる', 'たべる')).toEqual([
      { text: '食', reading: 'た' },
      { text: 'べる' },
    ])
    expect(buildFurigana('古い', 'ふるい')).toEqual([
      { text: '古', reading: 'ふる' },
      { text: 'い' },
    ])
    expect(buildFurigana('お茶', 'おちゃ')).toEqual([
      { text: 'お' },
      { text: '茶', reading: 'ちゃ' },
    ])
    expect(buildFurigana('食べ物', 'たべもの')).toEqual([
      { text: '食', reading: 'た' },
      { text: 'べ' },
      { text: '物', reading: 'もの' },
    ])
  })

  it('ставит чтение над всей группой кандзи без кана-якорей', () => {
    expect(buildFurigana('日本語', 'にほんご')).toEqual([
      { text: '日本語', reading: 'にほんご' },
    ])
    expect(buildFurigana('留学生', 'りゅうがくせい')).toEqual([
      { text: '留学生', reading: 'りゅうがくせい' },
    ])
  })

  it('понимает катакану в чтении и пунктуацию в слове', () => {
    expect(buildFurigana('食べる', 'タベル')).toEqual([
      { text: '食', reading: 'た' },
      { text: 'べる' },
    ])
    expect(buildFurigana('食べる。', 'たべる')).toEqual([
      { text: '食', reading: 'た' },
      { text: 'べる' },
      { text: '。' },
    ])
  })

  it('возвращает null, если чтение не сходится с написанием', () => {
    expect(buildFurigana('食べる', 'のむ')).toBeNull()
    expect(buildFurigana('たべる', 'たべる')).toBeNull()
    expect(buildFurigana('食べる', '')).toBeNull()
  })
})

describe('furiganaReadingForCard', () => {
  it('берёт кану из карточки слова', () => {
    const card = makeCard({
      template: 'word',
      front: '病気',
      kanjiForm: '病気',
      kanaForm: 'びょうき',
    })
    expect(furiganaReadingForCard(card, '病気')).toBe('びょうき')
    expect(furiganaReadingForCard(card, 'びょうき')).toBe('')
  })

  it('берёт первое чтение карточки кандзи', () => {
    const card = makeCard({
      template: 'kanji',
      front: '水',
      readings: [{ id: 'r1', kana: 'みず', transcription: 'mizu' }],
    })
    expect(furiganaReadingForCard(card, '水')).toBe('みず')
  })
})

describe('furiganaReadingForToken', () => {
  const token = (patch: Partial<TextToken> = {}): TextToken => ({
    surface: '食べた',
    base: '食べる',
    reading: 'タベタ',
    pos: '動詞',
    start: 0,
    end: 3,
    kind: 'word',
    known: true,
    ...patch,
  })

  it('переводит чтение токена в хирагану', () => {
    expect(furiganaReadingForToken(token())).toBe('たべた')
  })

  it('не делает фуригану для частиц и слов без кандзи', () => {
    expect(furiganaReadingForToken(token({ kind: 'particle' }))).toBe('')
    expect(
      furiganaReadingForToken(token({ surface: 'たべた', reading: 'タベタ' })),
    ).toBe('')
  })
})

describe('furiganaVisible', () => {
  it('учитывает режим настройки', () => {
    expect(furiganaVisible('off', true)).toBe(false)
    expect(furiganaVisible('button', false)).toBe(false)
    expect(furiganaVisible('button', true)).toBe(true)
    expect(furiganaVisible('always', false)).toBe(true)
  })
})
