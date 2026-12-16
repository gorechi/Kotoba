import { describe, expect, it } from 'vitest'
import {
  CARD_TEMPLATES,
  CARD_TEMPLATE_CAPABILITIES,
  USER_CARD_TEMPLATES,
  WORD_LIKE_USER_TEMPLATES,
  cardTemplateCapabilities,
  isCheckedCardTemplate,
  isKanjiTemplate,
  isWordLikeTemplate,
  legacyDeckTemplate,
  templateUsesGeneratedForms,
} from './card-templates'

describe('возможности шаблонов', () => {
  it('описывает все шаблоны', () => {
    for (const template of CARD_TEMPLATES) {
      expect(CARD_TEMPLATE_CAPABILITIES[template]).toBeTruthy()
    }
  })

  it('кана — системный шаблон без форм и проверки', () => {
    const kana = cardTemplateCapabilities('kana')
    expect(kana.user).toBe(false)
    expect(kana.script).toBe('kana')
    expect(kana.detection).toBe('none')
    expect(kana.forms).toBeNull()
    expect(USER_CARD_TEMPLATES).not.toContain('kana')
  })

  it('кандзи — пользовательский шаблон со списком чтений', () => {
    const kanji = cardTemplateCapabilities('kanji')
    expect(kanji.user).toBe(true)
    expect(kanji.readings).toBe(true)
    expect(kanji.detection).toBe('kanji')
    expect(isKanjiTemplate('kanji')).toBe(true)
    expect(isWordLikeTemplate('kanji')).toBe(false)
  })

  it('слово, глагол и прилагательное имеют кану и кандзи', () => {
    for (const template of ['word', 'verb', 'adjective'] as const) {
      const capabilities = cardTemplateCapabilities(template)
      expect(capabilities.script).toBe('word')
      expect(capabilities.kanaForm).toBe(true)
      expect(capabilities.kanjiForm).toBe(true)
      expect(isWordLikeTemplate(template)).toBe(true)
    }
  })

  it('генерируемые формы есть только у глагола и прилагательного', () => {
    expect(cardTemplateCapabilities('verb').forms).toBe('verb')
    expect(cardTemplateCapabilities('adjective').forms).toBe('adjective')
    expect(cardTemplateCapabilities('word').forms).toBeNull()
    expect(cardTemplateCapabilities('kanji').forms).toBeNull()
    expect(templateUsesGeneratedForms('verb')).toBe(true)
    expect(templateUsesGeneratedForms('word')).toBe(false)
  })

  it('фраза — пользовательский шаблон без форм и проверки', () => {
    const phrase = cardTemplateCapabilities('phrase')
    expect(phrase.user).toBe(true)
    expect(phrase.script).toBe('phrase')
    expect(phrase.forms).toBeNull()
    expect(phrase.readings).toBe(false)
    expect(isWordLikeTemplate('phrase')).toBe(false)
    expect(isKanjiTemplate('phrase')).toBe(false)
  })

  it('проверка по словарю включена только там, где есть что проверять', () => {
    expect(isCheckedCardTemplate('kana')).toBe(false)
    expect(isCheckedCardTemplate('word')).toBe(false)
    expect(isCheckedCardTemplate('phrase')).toBe(false)
    expect(isCheckedCardTemplate('kanji')).toBe(true)
    expect(isCheckedCardTemplate('verb')).toBe(true)
    expect(isCheckedCardTemplate('adjective')).toBe(true)
  })

  it('списки шаблонов выводятся из возможностей', () => {
    expect(USER_CARD_TEMPLATES).toEqual([
      'kanji',
      'word',
      'verb',
      'adjective',
      'phrase',
    ])
    expect(WORD_LIKE_USER_TEMPLATES).toEqual(['word', 'verb', 'adjective'])
  })

  it('старый тип колоды превращается в шаблон', () => {
    expect(legacyDeckTemplate('kanji', false)).toBe('kanji')
    expect(legacyDeckTemplate('kana', false)).toBe('kana')
    expect(legacyDeckTemplate(undefined, true)).toBe('kana')
    expect(legacyDeckTemplate(undefined, false)).toBe('word')
  })
})
