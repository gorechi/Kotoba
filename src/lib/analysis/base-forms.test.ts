import { describe, expect, it } from 'vitest'
import {
  findBaseFormCandidates,
  matchingAdjectiveForm,
  matchingVerbForm,
} from './base-forms'

describe('findBaseFormCandidates', () => {
  it('находит базу для вежливых и прошедших форм глагола', async () => {
    expect(await findBaseFormCandidates('いただきます', 'verb')).toEqual([
      { base: 'いただく', reading: 'イタダク', pos: '動詞' },
    ])
    expect(await findBaseFormCandidates('いただいた', 'verb')).toEqual([
      { base: 'いただく', reading: 'イタダク', pos: '動詞' },
    ])
    expect(await findBaseFormCandidates('いただいて', 'verb')).toEqual([
      { base: 'いただく', reading: 'イタダク', pos: '動詞' },
    ])
  })

  it('ничего не предлагает для незаконченного слова', async () => {
    expect(await findBaseFormCandidates('いただ', 'verb')).toEqual([])
  })

  it('ничего не предлагает для неизвестного слова', async () => {
    expect(await findBaseFormCandidates('ぱぱます', 'verb')).toEqual([])
  })

  it('не предлагает замену для базовой формы', async () => {
    expect(await findBaseFormCandidates('食べる', 'verb')).toEqual([])
    expect(await findBaseFormCandidates('調べる', 'verb')).toEqual([])
    expect(await findBaseFormCandidates('食べ始める', 'verb')).toEqual([])
  })

  it('предпочитает полную словарную форму составного глагола', async () => {
    const candidates = await findBaseFormCandidates('食べ始めた', 'verb')
    expect(candidates.map((item) => item.base)).toEqual(['食べ始める'])
  })

  it('собирает словарную форму составного глагола на する', async () => {
    expect(await findBaseFormCandidates('勉強します', 'verb')).toEqual([
      { base: '勉強する', reading: 'ベンキョウスル', pos: '動詞' },
    ])
    expect(await findBaseFormCandidates('勉強した', 'verb')).toEqual([
      { base: '勉強する', reading: 'ベンキョウスル', pos: '動詞' },
    ])
    expect(await findBaseFormCandidates('勉強する', 'verb')).toEqual([])
  })

  it('не добавляет ложные словарные формы', async () => {
    expect(await findBaseFormCandidates('します', 'verb')).toEqual([
      { base: 'する', reading: 'スル', pos: '動詞' },
    ])
    expect(await findBaseFormCandidates('読みます', 'verb')).toEqual([
      { base: '読む', reading: 'ヨム', pos: '動詞' },
    ])
  })

  it('не трогает фразы и составные сказуемые', async () => {
    expect(await findBaseFormCandidates('コーヒーを飲みます', 'verb')).toEqual([])
    expect(await findBaseFormCandidates('持ってくる', 'verb')).toEqual([])
    expect(await findBaseFormCandidates('持ってきた', 'verb')).toEqual([])
    expect(await findBaseFormCandidates('食べていく', 'verb')).toEqual([])
  })

  it('находит базу для прилагательных', async () => {
    expect(await findBaseFormCandidates('美しかった', 'adjective')).toEqual([
      { base: '美しい', reading: 'ウツクシイ', pos: '形容詞' },
    ])
    expect(await findBaseFormCandidates('静かだった', 'adjective')).toEqual([
      { base: '静か', reading: 'シズカ', pos: '名詞' },
    ])
    expect(await findBaseFormCandidates('きれい', 'adjective')).toEqual([])
  })
})

describe('matching form keys', () => {
  it('находит форму, из которой получено исходное слово', () => {
    expect(matchingVerbForm('いただく', 'itadaku', 'いただきます')).toBe('masu')
    expect(matchingVerbForm('いただく', 'itadaku', 'いただいた')).toBe('ta')
    expect(matchingAdjectiveForm('美しい', '美しかった')).toBe('past')
    expect(matchingAdjectiveForm('静か', '静かだった')).toBe('past')
  })

  it('возвращает null для формы вне стандартного набора', () => {
    expect(matchingVerbForm('食べる', 'taberu', '食べさせられた')).toBeNull()
  })
})
