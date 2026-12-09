import { describe, expect, it } from 'vitest'
import {
  convertCyrillicInput,
  convertKanaInput,
  finalizeKanaInput,
} from './cyrillic-input'

describe('convertCyrillicInput', () => {
  it('переводит базовые слоги', () => {
    expect(convertCyrillicInput('ку', 'hiragana')).toBe('く')
    expect(convertCyrillicInput('си', 'hiragana')).toBe('し')
    expect(convertCyrillicInput('ши', 'hiragana')).toBe('し')
    expect(convertCyrillicInput('ти', 'hiragana')).toBe('ち')
    expect(convertCyrillicInput('чи', 'hiragana')).toBe('ち')
    expect(convertCyrillicInput('цу', 'hiragana')).toBe('つ')
    expect(convertCyrillicInput('фу', 'hiragana')).toBe('ふ')
    expect(convertCyrillicInput('дзи', 'hiragana')).toBe('じ')
    expect(convertCyrillicInput('дзя', 'hiragana')).toBe('じゃ')
  })

  it('собирает слово из привычной русской записи', () => {
    expect(convertCyrillicInput('кочира', 'hiragana')).toBe('こちら')
  })

  it('переводит текст в катакану', () => {
    expect(convertCyrillicInput('ку', 'katakana')).toBe('ク')
    expect(convertCyrillicInput('си', 'katakana')).toBe('シ')
    expect(convertCyrillicInput('дзя', 'katakana')).toBe('ジャ')
  })

  it('различает ぢ/づ и ディ/ドゥ по режиму', () => {
    expect(convertCyrillicInput('ди', 'hiragana')).toBe('ぢ')
    expect(convertCyrillicInput('ду', 'hiragana')).toBe('づ')
    expect(convertCyrillicInput('ди', 'katakana')).toBe('ディ')
    expect(convertCyrillicInput('ду', 'katakana')).toBe('ドゥ')
  })

  it('использует во для を', () => {
    expect(convertCyrillicInput('во', 'hiragana')).toBe('を')
    expect(convertCyrillicInput('во', 'katakana')).toBe('ヲ')
  })

  it('понимает ёон и малые гласные', () => {
    expect(convertCyrillicInput('кя', 'hiragana')).toBe('きゃ')
    expect(convertCyrillicInput('сё', 'hiragana')).toBe('しょ')
    expect(convertCyrillicInput('тю', 'hiragana')).toBe('ちゅ')
    expect(convertCyrillicInput('фа', 'katakana')).toBe('ファ')
    expect(convertCyrillicInput('че', 'katakana')).toBe('チェ')
  })

  it('не принимает я/ю/ё за долгую гласную', () => {
    expect(convertCyrillicInput('оёгу', 'hiragana')).toBe('およぐ')
    expect(convertCyrillicInput('оёгу', 'katakana')).toBe('オヨグ')
    expect(convertCyrillicInput('ая', 'hiragana')).toBe('あや')
    expect(convertCyrillicInput('ую', 'hiragana')).toBe('うゆ')
  })

  it('делает っ из удвоенной согласной', () => {
    expect(convertCyrillicInput('кка', 'hiragana')).toBe('っか')
    expect(convertCyrillicInput('гаккоо', 'hiragana')).toBe('がっこお')
    expect(convertCyrillicInput('гаккоу', 'hiragana')).toBe('がっこう')
    expect(convertCyrillicInput('кка', 'katakana')).toBe('ッカ')
  })

  it('в хирагане повторяет гласную, а в катакане ставит ー', () => {
    expect(convertCyrillicInput('каа', 'hiragana')).toBe('かあ')
    expect(convertCyrillicInput('коо', 'katakana')).toBe('コー')
    expect(convertCyrillicInput('ка:', 'hiragana')).toBe('かあ')
    expect(convertCyrillicInput('кааа', 'hiragana')).toBe('かああ')
  })

  it('не вставляет ー в хирагану в слове とおい', () => {
    expect(convertCyrillicInput('тоои', 'hiragana')).toBe('とおい')
    expect(convertCyrillicInput('то:и', 'hiragana')).toBe('とおい')
    expect(convertCyrillicInput('тоо', 'katakana')).toBe('トー')
  })

  it('понимает ん перед гласной через разделители', () => {
    expect(convertCyrillicInput('на', 'hiragana')).toBe('な')
    expect(convertCyrillicInput('нъа', 'hiragana')).toBe('んあ')
    expect(convertCyrillicInput("н'а", 'hiragana')).toBe('んあ')
    expect(convertCyrillicInput('н-а', 'hiragana')).toBe('んあ')
  })

  it('сразу превращает конечную н в ん', () => {
    expect(convertCyrillicInput('кун', 'hiragana')).toBe('くん')
    expect(convertCyrillicInput('ун', 'hiragana')).toBe('うん')
    expect(convertCyrillicInput('к', 'hiragana')).toBe('к')
    expect(convertCyrillicInput('кука', 'hiragana')).toBe('くか')
  })

  it('переосмысляет ん как начало слога перед гласной', () => {
    expect(convertCyrillicInput('くんа', 'hiragana')).toBe('くな')
    expect(convertCyrillicInput('くんя', 'hiragana')).toBe('くにゃ')
    expect(convertCyrillicInput('んъ', 'hiragana')).toBe('んъ')
    expect(convertCyrillicInput('んъа', 'hiragana')).toBe('んあ')
  })

  it('принимает дз как з', () => {
    expect(convertCyrillicInput('за', 'hiragana')).toBe('ざ')
    expect(convertCyrillicInput('зи', 'hiragana')).toBe('じ')
    expect(convertCyrillicInput('зу', 'hiragana')).toBe('ず')
    expect(convertCyrillicInput('зэ', 'hiragana')).toBe('ぜ')
    expect(convertCyrillicInput('зя', 'hiragana')).toBe('じゃ')
  })

  it('не трогает латиницу и готовые знаки', () => {
    expect(convertCyrillicInput('куka', 'hiragana')).toBe('くka')
    expect(convertCyrillicInput('かな', 'hiragana')).toBe('かな')
    expect(convertCyrillicInput('КУ', 'hiragana')).toBe('く')
  })
})

describe('convertKanaInput', () => {
  it('добавляет к кириллице латиницу и пунктуацию', () => {
    expect(convertKanaInput('ку, ', 'hiragana')).toBe('く、 ')
    expect(convertKanaInput('кун,', 'hiragana')).toBe('くん、')
    expect(convertKanaInput('куka', 'hiragana')).toBe('くか')
  })
})

describe('finalizeKanaInput', () => {
  it('доканчивает висящую н при уходе из поля', () => {
    expect(finalizeKanaInput('кун', 'hiragana')).toBe('くん')
    expect(finalizeKanaInput('кун', 'katakana')).toBe('クン')
    expect(finalizeKanaInput('ку', 'hiragana')).toBe('く')
  })
})
