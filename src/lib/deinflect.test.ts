import { describe, expect, it } from 'vitest'
import { deinflect, isInflectable } from './deinflect'

describe('deinflect', () => {
  it('восстанавливает вежливые и прошедшие формы', () => {
    expect(deinflect('行きました')).toContain('行く')
    expect(deinflect('食べませんでした')).toContain('食べる')
    expect(deinflect('話しませんでした')).toContain('話す')
    expect(deinflect('勉強します')).toContain('勉強する')
    expect(deinflect('来ました')).toContain('来る')
  })

  it('восстанавливает て- и た-формы', () => {
    expect(deinflect('行って')).toContain('行く')
    expect(deinflect('書いて')).toContain('書く')
    expect(deinflect('読んで')).toContain('読む')
    expect(deinflect('泳いで')).toContain('泳ぐ')
    expect(deinflect('待った')).toContain('待つ')
    expect(deinflect('食べた')).toContain('食べる')
    expect(deinflect('して')).toContain('する')
    expect(deinflect('来て')).toContain('来る')
  })

  it('восстанавливает прогрессив и служебные глаголы', () => {
    expect(deinflect('食べています')).toContain('食べる')
    expect(deinflect('行っています')).toContain('行く')
    expect(deinflect('読んでいました')).toContain('読む')
    expect(deinflect('食べてしまった')).toContain('食べる')
    expect(deinflect('書いてある')).toContain('書く')
    expect(deinflect('食べてください')).toContain('食べる')
  })

  it('восстанавливает отрицание', () => {
    expect(deinflect('行かない')).toContain('行く')
    expect(deinflect('書かなかった')).toContain('書く')
    expect(deinflect('食べなかった')).toContain('食べる')
    expect(deinflect('行かずに')).toContain('行く')
    expect(deinflect('行かなきゃ')).toContain('行く')
  })

  it('восстанавливает потенциал, пассив и каузатив', () => {
    expect(deinflect('行ける')).toContain('行く')
    expect(deinflect('行かれる')).toContain('行く')
    expect(deinflect('行かせる')).toContain('行く')
    expect(deinflect('買われる')).toContain('買う')
    expect(deinflect('買わせる')).toContain('買う')
    expect(deinflect('買わない')).toContain('買う')
    expect(deinflect('食べられる')).toContain('食べる')
    expect(deinflect('食べさせる')).toContain('食べる')
    expect(deinflect('食べさせられた')).toContain('食べる')
    expect(deinflect('行かせられませんでした')).toContain('行く')
    expect(deinflect('勉強される')).toContain('勉強する')
    expect(deinflect('勉強させる')).toContain('勉強する')
  })

  it('восстанавливает волитив и условие', () => {
    expect(deinflect('行こう')).toContain('行く')
    expect(deinflect('食べよう')).toContain('食べる')
    expect(deinflect('行けば')).toContain('行く')
    expect(deinflect('食べれば')).toContain('食べる')
    expect(deinflect('話せば')).toContain('話す')
    expect(deinflect('買えば')).toContain('買う')
  })

  it('восстанавливает формы прилагательных', () => {
    expect(deinflect('高かった')).toContain('高い')
    expect(deinflect('高くなかった')).toContain('高い')
    expect(deinflect('高くない')).toContain('高い')
    expect(deinflect('高くて')).toContain('高い')
    expect(deinflect('高ければ')).toContain('高い')
    expect(deinflect('高くなる')).toContain('高い')
    expect(deinflect('高そう')).toContain('高い')
    expect(deinflect('高すぎる')).toContain('高い')
    expect(deinflect('食べすぎる')).toContain('食べる')
    expect(deinflect('よかった')).toContain('いい')
    expect(deinflect('よかった')).toContain('よい')
  })

  it('не разбирает обычные существительные как глаголы', () => {
    expect(deinflect('銀行')).not.toContain('行く')
    expect(deinflect('食べ物')).not.toContain('食べる')
    expect(deinflect('切手')).not.toContain('切る')
    expect(deinflect('行く')).not.toContain('行い')
  })

  it('понимает, какие окончания вообще стоит разбирать', () => {
    expect(isInflectable('行きました')).toBe(true)
    expect(isInflectable('食べています')).toBe(true)
    expect(isInflectable('高かった')).toBe(true)
    expect(isInflectable('よかった')).toBe(true)
    expect(isInflectable('来い')).toBe(true)
    expect(isInflectable('銀行')).toBe(false)
    expect(isInflectable('食べ物')).toBe(false)
  })
})
