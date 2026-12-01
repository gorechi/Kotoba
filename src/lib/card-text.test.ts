import { describe, expect, it } from 'vitest'
import { classifyCardText } from './card-text'

describe('classifyCardText', () => {
  it('распознаёт чистую хирагану и катакану', () => {
    expect(classifyCardText('あ')).toBe('kana')
    expect(classifyCardText('ア')).toBe('kana')
    expect(classifyCardText('ねこ')).toBe('word')
    expect(classifyCardText('ネコ')).toBe('word')
    expect(classifyCardText('コーヒー')).toBe('word')
    expect(classifyCardText(' はい ')).toBe('word')
  })

  it('распознаёт ровно один кандзи', () => {
    expect(classifyCardText('猫')).toBe('kanji')
    expect(classifyCardText(' 行 ')).toBe('kanji')
  })

  it('не поддерживает смесь каны и кандзи', () => {
    expect(classifyCardText('行く')).toBeNull()
    expect(classifyCardText('食べました')).toBeNull()
  })

  it('не поддерживает несколько кандзи', () => {
    expect(classifyCardText('猫犬')).toBeNull()
  })

  it('не поддерживает знаки препинания и пустой текст', () => {
    expect(classifyCardText('はい。')).toBeNull()
    expect(classifyCardText('・')).toBeNull()
    expect(classifyCardText('')).toBeNull()
    expect(classifyCardText('   ')).toBeNull()
  })
})
