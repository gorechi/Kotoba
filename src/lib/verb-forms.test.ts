import { describe, expect, it } from 'vitest'
import {
  detectVerbClass,
  generateVerbForms,
  resolveVerbForms,
  verbFormOverrides,
} from './verb-forms'
import { deinflect } from './deinflect'

describe('detectVerbClass', () => {
  it('различает годан и ичидан', () => {
    expect(detectVerbClass('行く')).toBe('godan')
    expect(detectVerbClass('食べる')).toBe('ichidan')
    expect(detectVerbClass('見る', 'miru')).toBe('ichidan')
    expect(detectVerbClass('着る', 'kiru')).toBe('ichidan')
    expect(detectVerbClass('似る', 'niru')).toBe('ichidan')
    expect(detectVerbClass('分かる', 'wakaru')).toBe('godan')
  })

  it('знает исключения годан на -る', () => {
    const verbs = [
      '帰る',
      '返る',
      '入る',
      '走る',
      '知る',
      '切る',
      '要る',
      '限る',
      '滑る',
      '蹴る',
    ]
    for (const verb of verbs) {
      expect(detectVerbClass(verb)).toBe('godan')
    }
  })

  it('узнаёт однозначные годан-глаголы, записанные каной', () => {
    const verbs = ['はいる', 'はしる', 'しる', 'すべる', 'しゃべる', 'にぎる', 'ちる']
    for (const verb of verbs) {
      expect(detectVerbClass(verb)).toBe('godan')
    }
  })

  it('распознаёт する и 来る', () => {
    expect(detectVerbClass('する')).toBe('suru')
    expect(detectVerbClass('勉強する')).toBe('suru')
    expect(detectVerbClass('来る')).toBe('kuru')
    expect(detectVerbClass('くる')).toBe('kuru')
    expect(detectVerbClass('持って来る')).toBe('kuru')
    expect(detectVerbClass('もってくる')).toBe('kuru')
  })

  it('не путает похожие глаголы с 来る и する', () => {
    expect(detectVerbClass('出来る')).toBe('ichidan')
    expect(detectVerbClass('つくる')).toBe('godan')
    expect(detectVerbClass('おくる')).toBe('godan')
  })
})

describe('generateVerbForms', () => {
  it('генерирует формы годан-глагола', () => {
    expect(generateVerbForms('行く')).toMatchObject({
      dictionary: '行く',
      masu: '行きます',
      masen: '行きません',
      mashita: '行きました',
      masenDeshita: '行きませんでした',
      te: '行って',
      ta: '行った',
      nai: '行かない',
      nakatta: '行かなかった',
      potential: '行ける',
      passive: '行かれる',
      causative: '行かせる',
      causativePassive: '行かせられる',
      volitional: '行こう',
      conditional: '行けば',
      imperative: '行け',
      tai: '行きたい',
      progressive: '行っている',
    })
  })

  it('генерирует формы ичидан-глагола', () => {
    expect(generateVerbForms('食べる')).toMatchObject({
      dictionary: '食べる',
      masu: '食べます',
      te: '食べて',
      ta: '食べた',
      nai: '食べない',
      potential: '食べられる',
      passive: '食べられる',
      causative: '食べさせる',
      causativePassive: '食べさせられる',
      volitional: '食べよう',
      conditional: '食べれば',
      imperative: '食べろ',
      tai: '食べたい',
      progressive: '食べている',
    })
  })

  it('генерирует формы する и составных глаголов', () => {
    expect(generateVerbForms('する')).toMatchObject({
      masu: 'します',
      te: 'して',
      ta: 'した',
      nai: 'しない',
      potential: 'できる',
      passive: 'される',
      causative: 'させる',
      volitional: 'しよう',
      conditional: 'すれば',
      imperative: 'しろ',
    })
    expect(generateVerbForms('勉強する')).toMatchObject({
      masu: '勉強します',
      te: '勉強して',
      nai: '勉強しない',
      potential: '勉強できる',
      progressive: '勉強している',
    })
  })

  it('генерирует формы 来る в кандзи и кане', () => {
    expect(generateVerbForms('来る')).toMatchObject({
      masu: '来ます',
      te: '来て',
      ta: '来た',
      nai: '来ない',
      potential: '来られる',
      causative: '来させる',
      volitional: '来よう',
      conditional: '来れば',
      imperative: '来い',
      progressive: '来ている',
    })
    expect(generateVerbForms('くる')).toMatchObject({
      masu: 'きます',
      te: 'きて',
      ta: 'きた',
      nai: 'こない',
      potential: 'こられる',
      causative: 'こさせる',
      volitional: 'こよう',
      conditional: 'くれば',
      imperative: 'こい',
      progressive: 'きている',
    })
  })

  it('учитывает особые случаи', () => {
    expect(generateVerbForms('行く')).toMatchObject({
      te: '行って',
      ta: '行った',
    })
    expect(generateVerbForms('問う')).toMatchObject({
      te: '問うて',
      ta: '問うた',
    })
    expect(generateVerbForms('持って行く')).toMatchObject({
      te: '持って行って',
      ta: '持って行った',
    })
    expect(generateVerbForms('ある')).toMatchObject({
      nai: 'ない',
      nakatta: 'なかった',
      potential: 'ありえる',
    })
    expect(generateVerbForms('出来る')).toMatchObject({
      masu: '出来ます',
      te: '出来て',
      nai: '出来ない',
    })
    expect(generateVerbForms('くれる')).toMatchObject({
      imperative: 'くれ',
    })
    expect(generateVerbForms('くださる')).toMatchObject({
      masu: 'くださいます',
      imperative: 'ください',
    })
  })

  it('сохраняет и применяет ручные правки', () => {
    const generated = generateVerbForms('行く')
    const values = { ...generated, te: '行って（例外）' }
    const overrides = verbFormOverrides(generated, values)
    expect(overrides).toEqual({ te: '行って（例外）' })
    expect(
      resolveVerbForms('行く', 'godan', overrides).find((form) => form.key === 'te')
        ?.value,
    ).toBe('行って（例外）')
  })

  it('сгенерированные формы проходят обратную деинфлексию', () => {
    for (const [base, verbClass] of [
      ['行く', 'godan'],
      ['食べる', 'ichidan'],
      ['勉強する', 'suru'],
      ['来る', 'kuru'],
    ] as const) {
      const forms = generateVerbForms(base, verbClass)
      for (const key of ['masu', 'mashita', 'te', 'ta', 'nai', 'conditional'] as const) {
        expect(deinflect(forms[key])).toContain(base)
      }
    }
  })
})
