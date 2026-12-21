import { describe, expect, it } from 'vitest'
import {
  parseCsvReadingsList,
  validateCsvRow,
  validationMessageKey,
} from './csv-validation'

describe('csv-validation', () => {
  it('считает корректную строку валидной без замечаний', () => {
    expect(
      validateCsvRow({
        template: 'word',
        front: '水',
        meaning: 'вода',
      }),
    ).toEqual({ errors: [], warnings: [] })
  })

  it('требует основное написание и перевод для не-кандзи', () => {
    expect(
      validateCsvRow({ template: 'word', front: '  ', meaning: 'вода' }).errors,
    ).toEqual([{ code: 'frontRequired', severity: 'error' }])
    expect(
      validateCsvRow({ template: 'word', front: '水', meaning: ' ' }).errors,
    ).toEqual([{ code: 'meaningRequired', severity: 'error' }])
  })

  it('проверяет, что в шаблоне кандзи ровно один иероглиф', () => {
    expect(
      validateCsvRow({
        template: 'kanji',
        front: '漢字',
        meaning: 'иероглифы',
      }).errors,
    ).toEqual([{ code: 'kanjiSingle', severity: 'error' }])
    expect(
      validateCsvRow({ template: 'kanji', front: '水', meaning: 'вода' }).errors,
    ).toEqual([])
  })

  it('проверяет типы и формат чтений кандзи', () => {
    expect(
      validateCsvRow({
        template: 'kanji',
        front: '水',
        meaning: 'вода',
        readings: 'みず:wrong',
      }).errors,
    ).toEqual([{ code: 'readingTypeInvalid', severity: 'error' }])
    expect(
      validateCsvRow({
        template: 'kanji',
        front: '水',
        meaning: 'вода',
        readings: ':on',
      }).errors,
    ).toEqual([{ code: 'readingsMalformed', severity: 'error' }])
    expect(
      validateCsvRow({
        template: 'kanji',
        front: '水',
        meaning: 'вода',
        readings: 'みず:kun;すい:on',
      }).errors,
    ).toEqual([])
  })

  it('проверяет перечисления вежливости и классов', () => {
    expect(
      validateCsvRow({
        template: 'phrase',
        front: 'おはよう',
        meaning: 'доброе утро',
        politeness: 'formal',
      }).errors,
    ).toEqual([{ code: 'politenessInvalid', severity: 'error' }])
    expect(
      validateCsvRow({
        template: 'verb',
        front: '書く',
        meaning: 'писать',
        verbClass: 'wrong',
      }).errors,
    ).toEqual([{ code: 'verbClassInvalid', severity: 'error' }])
    expect(
      validateCsvRow({
        template: 'adjective',
        front: '高い',
        meaning: 'высокий',
        adjectiveClass: 'wrong',
      }).errors,
    ).toEqual([{ code: 'adjectiveClassInvalid', severity: 'error' }])
  })

  it('возвращает мягкие предупреждения, не блокируя строку', () => {
    expect(
      validateCsvRow({
        template: 'kana',
        front: 'abc',
        meaning: 'letters',
      }),
    ).toEqual({
      errors: [],
      warnings: [{ code: 'kanaFrontNotKana', severity: 'warning' }],
    })

    expect(
      validateCsvRow({
        template: 'verb',
        front: '書く',
        meaning: 'писать',
        verbForms: 'te=書いて;broken;unknown=foo',
      }).warnings,
    ).toEqual([{ code: 'formEntryIgnored', severity: 'warning' }])
  })

  it('строит ключ локали для каждого кода ошибки', () => {
    expect(validationMessageKey('kanjiSingle')).toBe(
      'data.validation.kanjiSingle',
    )
  })

  it('разбирает список чтений кандзи', () => {
    expect(parseCsvReadingsList('みず:kun; すい:on')).toEqual({
      entries: [
        { kana: 'みず', type: 'kun' },
        { kana: 'すい', type: 'on' },
      ],
      invalid: false,
    })
  })
})
