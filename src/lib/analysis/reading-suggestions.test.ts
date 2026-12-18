import { describe, expect, it } from 'vitest'
import {
  lookupDictionaryReadings,
  lookupDictionaryReadingsSync,
  preloadPosDictionary,
} from './pos-dictionary'
import { lookupDerivedReading } from './reading-fallback'

describe('lookupDictionaryReadings', () => {
  it('предлагает частотное чтение первым', async () => {
    const readings = await lookupDictionaryReadings('赤')

    expect(readings[0]).toEqual({
      kana: 'あか',
      common: true,
      usuallyKana: false,
    })
  })

  it('не поднимает редкое чтение у 白', async () => {
    const readings = await lookupDictionaryReadings('白')

    expect(readings.map((item) => item.kana)).toEqual(['しろ'])
  })

  it('показывает несколько чтений, частотные первыми', async () => {
    const readings = await lookupDictionaryReadings('端')

    expect(readings).toEqual([
      { kana: 'はし', common: true, usuallyKana: false },
      { kana: 'はじ', common: false, usuallyKana: false },
      { kana: 'はな', common: false, usuallyKana: false },
    ])
  })

  it('собирает чтения частотных вариантов слова', async () => {
    const readings = await lookupDictionaryReadings('上')

    expect(readings.map((item) => item.kana)).toEqual([
      'うえ',
      'かみ',
      'じょう',
    ])
  })

  it('помечает слово, обычно пишущееся каной', async () => {
    const readings = await lookupDictionaryReadings('麗らか')

    expect(readings).toEqual([
      { kana: 'うららか', common: false, usuallyKana: true },
    ])
  })

  it('для кана-слова не подмешивает чтения омонимичных статей', async () => {
    const readings = await lookupDictionaryReadings('はし')

    expect(readings.map((item) => item.kana)).toEqual(['はし'])
  })

  it('возвращает пустой список для неизвестного слова', async () => {
    expect(await lookupDictionaryReadings('ぱぱます')).toEqual([])
  })

  it('подбирает чтение производной формы без отдельной статьи', async () => {
    expect(await lookupDerivedReading('優しさ')).toEqual([
      { kana: 'やさしさ', common: false, usuallyKana: false },
    ])
  })

  it('не подбирает чтение для слова, совпадающего с леммой', async () => {
    expect(await lookupDerivedReading('未知語')).toEqual([])
    expect(await lookupDerivedReading('   ')).toEqual([])
  })

  it('после загрузки доступен синхронный поиск', async () => {
    await preloadPosDictionary()
    await lookupDictionaryReadings('赤')

    expect(lookupDictionaryReadingsSync('赤')[0]).toMatchObject({
      kana: 'あか',
      common: true,
    })
  })
})
