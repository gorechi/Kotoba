import { describe, expect, it } from 'vitest'
import {
  adjectiveFormDefs,
  adjectiveFormOverrides,
  detectAdjectiveClass,
  generateAdjectiveForms,
  resolveAdjectiveForms,
} from './adjective-forms'

describe('detectAdjectiveClass', () => {
  it('различает и- и на-прилагательные', () => {
    expect(detectAdjectiveClass('高い')).toBe('i')
    expect(detectAdjectiveClass('かわいい')).toBe('i')
    expect(detectAdjectiveClass('かっこいい')).toBe('i')
    expect(detectAdjectiveClass('静か')).toBe('na')
    expect(detectAdjectiveClass('便利')).toBe('na')
  })

  it('знает на-прилагательные на -い', () => {
    for (const word of [
      'きれい',
      'きらい',
      'とくい',
      'ゆうめい',
      'いがい',
      'さいわい',
      'ゆかい',
      'あんい',
      'ふへい',
    ]) {
      expect(detectAdjectiveClass(word)).toBe('na')
    }
  })
})

describe('generateAdjectiveForms', () => {
  it('генерирует формы и-прилагательного', () => {
    expect(generateAdjectiveForms('高い')).toMatchObject({
      dictionary: '高い',
      attributive: '高い',
      negative: '高くない',
      past: '高かった',
      pastNegative: '高くなかった',
      te: '高くて',
      adverb: '高く',
      conditional: '高ければ',
      polite: '高いです',
      politeNegative: '高くないです',
      politePast: '高かったです',
      politePastNegative: '高くなかったです',
      presumptive: '高いだろう',
      nominal: '高さ',
      sou: '高そう',
      sugiru: '高すぎる',
      naru: '高くなる',
      suru: '高くする',
    })
  })

  it('генерирует формы на-прилагательного', () => {
    expect(generateAdjectiveForms('静か')).toMatchObject({
      dictionary: '静か',
      attributive: '静かな',
      negative: '静かじゃない',
      past: '静かだった',
      pastNegative: '静かじゃなかった',
      te: '静かで',
      adverb: '静かに',
      conditional: '静かなら',
      polite: '静かです',
      politeNegative: '静かじゃないです',
      politePast: '静かでした',
      politePastNegative: '静かじゃなかったです',
      presumptive: '静かだろう',
      nominal: '静かさ',
      sou: '静かそう',
      sugiru: '静かすぎる',
      naru: '静かになる',
      suru: '静かにする',
    })
  })

  it('учитывает исключение いい', () => {
    expect(generateAdjectiveForms('いい')).toMatchObject({
      dictionary: 'いい',
      negative: 'よくない',
      past: 'よかった',
      pastNegative: 'よくなかった',
      te: 'よくて',
      adverb: 'よく',
      conditional: 'よければ',
      polite: 'いいです',
      nominal: 'よさ',
      sou: 'よさそう',
      naru: 'よくなる',
      suru: 'よくする',
    })
    expect(generateAdjectiveForms('かっこいい')).toMatchObject({
      negative: 'かっこよくない',
      past: 'かっこよかった',
      adverb: 'かっこよく',
      sou: 'かっこよさそう',
    })
    expect(generateAdjectiveForms('かわいい')).toMatchObject({
      negative: 'かわいくない',
      past: 'かわいかった',
      sou: 'かわいそう',
    })
  })

  it('не применяет окончания к пустому слову', () => {
    expect(generateAdjectiveForms('')).toMatchObject({
      dictionary: '',
      negative: '',
      past: '',
    })
  })
})

describe('adjectiveFormDefs', () => {
  it('не дублирует словарную форму и убирает な-форму у и-прилагательных', () => {
    const iKeys = adjectiveFormDefs('i').map((form) => form.key)
    expect(iKeys).not.toContain('dictionary')
    expect(iKeys).not.toContain('attributive')
    expect(iKeys).toContain('negative')

    const naKeys = adjectiveFormDefs('na').map((form) => form.key)
    expect(naKeys).toContain('attributive')
    expect(naKeys).not.toContain('dictionary')
  })
})

describe('ручные правки', () => {
  it('сохраняет и применяет отличия', () => {
    const generated = generateAdjectiveForms('高い')
    const values = { ...generated, past: '高かった（вручную）' }
    const overrides = adjectiveFormOverrides(generated, values)
    expect(overrides).toEqual({ past: '高かった（вручную）' })
    expect(
      resolveAdjectiveForms('高い', 'i', overrides).find(
        (form) => form.key === 'past',
      )?.value,
    ).toBe('高かった（вручную）')
  })
})
