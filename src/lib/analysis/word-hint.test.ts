import { describe, expect, it } from 'vitest'
import { toCyrillic } from '../cyrillic'
import { analyzeWordHint } from './word-hint'
import { lookupWordIdentity } from './word-identity'

describe('analyzeWordHint', () => {
  it('разбирает спрягаемую форму в контексте предложения', async () => {
    const sentence = '今日は本を読んだ'
    const start = sentence.indexOf('読んだ')
    const hint = await analyzeWordHint(sentence, start, start + '読んだ'.length)

    expect(hint).toMatchObject({
      status: 'found',
      surface: '読んだ',
      lemma: '読む',
      likelyKind: 'verb',
      formLabelKey: 'verbForm.ta',
    })
    if (hint.status !== 'found') throw new Error('expected found')
    expect(hint.kinds).toContain('verb')
    expect(hint.formReading).toEqual({ kana: 'よんだ', transcription: 'yonda' })
    expect(hint.lemmaReading).toEqual({ kana: 'よむ', transcription: 'yomu' })
  })

  it('расширяет фрагмент, разрезанный Segmenter, до всей словоформы', async () => {
    const sentence = '今日は食べた。'
    const tail = await analyzeWordHint(sentence, 4, 6)
    expect(tail).toMatchObject({
      status: 'found',
      surface: '食べた',
      lemma: '食べる',
      likelyKind: 'verb',
    })

    const firstKanji = await analyzeWordHint(sentence, 3, 4)
    expect(firstKanji).toMatchObject({
      status: 'found',
      surface: '食べた',
      lemma: '食べる',
      likelyKind: 'verb',
    })
  })

  it('показывает чтение формы и леммы, если они различаются', async () => {
    const hint = await analyzeWordHint('食べた', 0, 3)

    expect(hint).toMatchObject({
      status: 'found',
      lemma: '食べる',
      formLabelKey: 'verbForm.ta',
    })
    if (hint.status !== 'found') throw new Error('expected found')
    expect(hint.formReading).toEqual({ kana: 'たべた', transcription: 'tabeta' })
    expect(hint.lemmaReading).toEqual({ kana: 'たべる', transcription: 'taberu' })
  })

  it('не дублирует чтение леммы для словарной формы', async () => {
    const hint = await analyzeWordHint('食べる', 0, 3)

    expect(hint).toMatchObject({
      status: 'found',
      surface: '食べる',
      lemma: '食べる',
      likelyKind: 'verb',
    })
    if (hint.status !== 'found') throw new Error('expected found')
    expect(hint.formReading?.kana).toBe('たべる')
    expect(hint.lemmaReading).toBeUndefined()
    expect(hint.formLabelKey).toBeUndefined()
  })

  it('сворачивает составную форму в главный разбор', async () => {
    const value = '食べさせられた'
    const hint = await analyzeWordHint(value, 0, value.length)

    expect(hint).toMatchObject({
      status: 'found',
      surface: value,
      lemma: '食べる',
      likelyKind: 'verb',
    })
    if (hint.status !== 'found') throw new Error('expected found')
    expect(hint.formReading?.kana).toBe('たべさせられた')
    expect(hint.lemmaReading?.kana).toBe('たべる')
  })

  it('различает прилагательные и на-прилагательные', async () => {
    const adjective = await analyzeWordHint('赤い', 0, 2)
    expect(adjective).toMatchObject({
      status: 'found',
      lemma: '赤い',
      likelyKind: 'adjective',
    })

    const naAdjective = await analyzeWordHint('静か', 0, 2)
    expect(naAdjective).toMatchObject({
      status: 'found',
      lemma: '静か',
      likelyKind: 'naAdjective',
    })
  })

  it('показывает одиночный кандзи как знак с чтениями KANJIDIC2', async () => {
    const hint = await analyzeWordHint('食', 0, 1)

    expect(hint.status).toBe('kanji')
    if (hint.status !== 'kanji') throw new Error('expected kanji')
    expect(hint.on.some((reading) => reading.kana === 'しょく')).toBe(true)
    expect(hint.kun.some((reading) => reading.kana === 'たべる')).toBe(true)
    expect(hint.on.find((reading) => reading.kana === 'しょく')?.transcription).toBe(
      'shoku',
    )
  })

  it('поддерживает кириллическую транскрипцию', async () => {
    const hint = await analyzeWordHint('食べる', 0, 3, {
      transcription: 'cyrillic',
    })
    if (hint.status !== 'found') throw new Error('expected found')
    expect(hint.formReading?.transcription).toBe(toCyrillic('たべる'))
  })

  it('не захватывает следующие частицы и служебные существительные', async () => {
    const fromParticle = await analyzeWordHint('行くから', 0, 2)
    expect(fromParticle).toMatchObject({
      status: 'found',
      surface: '行く',
      lemma: '行く',
      likelyKind: 'verb',
    })

    const withNoun = await analyzeWordHint('行くこと', 0, 2)
    expect(withNoun).toMatchObject({
      status: 'found',
      surface: '行く',
      lemma: '行く',
      likelyKind: 'verb',
    })

    const naAdjective = await analyzeWordHint('静かじゃない', 0, 2)
    expect(naAdjective).toMatchObject({
      status: 'found',
      surface: '静か',
      lemma: '静か',
      likelyKind: 'naAdjective',
    })
  })

  it('находит лемму у формы с вспомогательным глаголом', async () => {
    const hint = await analyzeWordHint('行くでしょう', 0, 2)

    expect(hint).toMatchObject({
      status: 'found',
      surface: '行くでしょう',
      lemma: '行く',
      likelyKind: 'verb',
    })
  })

  it('не захватывает связку で у существительного с суффиксом', async () => {
    const hint = await analyzeWordHint('工事中で', 0, 2)

    expect(hint).toMatchObject({
      status: 'found',
      surface: '工事中',
      lemma: '工事中',
      likelyKind: 'noun',
    })
  })

  it('честно возвращает unknown для слова не из словаря', async () => {
    const hint = await analyzeWordHint('ぬへへふ', 0, 4)
    expect(hint).toEqual({ status: 'unknown', surface: 'ぬへへふ' })
  })

  it('не показывает разбор kuromoji, если слова нет в словаре', async () => {
    const hint = await analyzeWordHint('XYZ', 0, 3)
    expect(hint).toEqual({ status: 'unknown', surface: 'XYZ' })
  })
})

describe('lookupWordIdentity', () => {
  it('сводит спрягаемую форму к словарной статье', async () => {
    const base = await lookupWordIdentity('食べる')
    const form = await lookupWordIdentity('食べた')

    expect(base).not.toBeNull()
    expect(form).toMatchObject({
      lemma: '食べる',
      entryId: base?.entryId,
      kinds: ['verb'],
      reading: 'たべる',
      exact: false,
    })
  })

  it('сводит вежливую форму к тому же глаголу', async () => {
    const base = await lookupWordIdentity('行く')
    const form = await lookupWordIdentity('行きます')

    expect(form).toMatchObject({
      lemma: '行く',
      entryId: base?.entryId,
      kinds: ['verb'],
      reading: 'いく',
      exact: false,
    })
  })

  it('различает омонимы はし по статье', async () => {
    const kana = await lookupWordIdentity('はし')
    const bridge = await lookupWordIdentity('橋')
    const chopsticks = await lookupWordIdentity('箸')

    expect(kana?.variantIds.length).toBeGreaterThan(1)
    expect(bridge?.entryId).toBe(kana?.entryId)
    expect(kana?.variantIds).toContain(chopsticks?.entryId)
    expect(chopsticks?.entryId).not.toBe(bridge?.entryId)
    expect(bridge?.kinds).toEqual(['noun'])
    expect(bridge?.reading).toBe('はし')
  })

  it('возвращает null для неизвестного слова', async () => {
    expect(await lookupWordIdentity('ぱぱます')).toBeNull()
  })
})
