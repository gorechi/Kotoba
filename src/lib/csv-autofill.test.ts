import { describe, expect, it } from 'vitest'
import { toCyrillic } from './cyrillic'
import { resolveCsvAutofill } from './csv-autofill'

describe('csv-autofill', () => {
  it('подбирает чтение и формы слова с кандзи', async () => {
    const result = await resolveCsvAutofill({
      template: 'word',
      front: '食べる',
      reading: '',
      transcription: 'romaji',
      enabled: true,
    })
    expect(result.reading).toBe('taberu')
    expect(result.kanaForm).toBe('たべる')
    expect(result.kanjiForm).toBe('食べる')
  })

  it('не перезаписывает явно указанное чтение', async () => {
    const result = await resolveCsvAutofill({
      template: 'word',
      front: '食べる',
      reading: 'tabemono',
      transcription: 'romaji',
      enabled: true,
    })
    expect(result.reading).toBeUndefined()
    expect(result.kanaForm).toBe('たべる')
  })

  it('собирает чтение фразы с пробелами и учитывает транскрипцию', async () => {
    const romaji = await resolveCsvAutofill({
      template: 'phrase',
      front: 'お疲れ様です',
      reading: '',
      transcription: 'romaji',
      enabled: true,
    })
    expect(romaji.reading).toBe('otsukaresama desu')

    const cyrillic = await resolveCsvAutofill({
      template: 'phrase',
      front: 'お疲れ様です',
      reading: '',
      transcription: 'cyrillic',
      enabled: true,
    })
    expect(cyrillic.reading).toBe(toCyrillic('おつかれさま です'))
  })

  it('определяет класс глагола и прилагательного по словарю', async () => {
    const verb = await resolveCsvAutofill({
      template: 'verb',
      front: '書く',
      reading: '',
      transcription: 'romaji',
      enabled: true,
    })
    expect(verb.verbClass).toBe('godan')
    expect(verb.reading).toBe('kaku')

    const adjective = await resolveCsvAutofill({
      template: 'adjective',
      front: '高い',
      reading: '',
      transcription: 'romaji',
      enabled: true,
    })
    expect(adjective.adjectiveClass).toBe('i')
    expect(adjective.reading).toBe('takai')
  })

  it('не выдумывает чтение и часть речи для неизвестного слова', async () => {
    const result = await resolveCsvAutofill({
      template: 'verb',
      front: '龘',
      reading: '',
      transcription: 'romaji',
      enabled: true,
    })
    expect(result.reading).toBeUndefined()
    expect(result.verbClass).toBeUndefined()
  })

  it('ничего не подставляет при отключённом автозаполнении и для кандзи', async () => {
    expect(
      await resolveCsvAutofill({
        template: 'word',
        front: '食べる',
        reading: '',
        transcription: 'romaji',
        enabled: false,
      }),
    ).toEqual({})

    expect(
      await resolveCsvAutofill({
        template: 'kanji',
        front: '水',
        reading: '',
        transcription: 'romaji',
        enabled: true,
      }),
    ).toEqual({})
  })
})
