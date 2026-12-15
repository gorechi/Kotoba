import crypto from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ID_MASK,
  unpackDictionaryEntry,
  type DictionaryAdjectiveClass,
  type DictionaryVerbClass,
  type DictionaryWordKind,
} from './pos-dictionary-format'

const dataUrl = (name: string) =>
  new URL(`../../data/dictionary/${name}`, import.meta.url)

function readJson<T>(name: string): T {
  return JSON.parse(readFileSync(dataUrl(name), 'utf8')) as T
}

const core = readJson<Record<string, number>>('core.json')
const variants = readJson<Record<string, number[]>>('variants.json')
const readings = readJson<Record<string, Array<[string, number]>>>('readings.json')
const manifest = readJson<{
  schemaVersion: number
  source: { entries: number; sha256: string }
  counts: { keys: number; variants: number; readings: number }
  files: {
    core: { sha256: string }
    variants: { sha256: string }
    readings: { sha256: string }
  }
}>('manifest.json')

function entry(key: string) {
  const packed = core[key]
  expect(packed, `key ${key} is missing`).toBeTypeOf('number')
  return unpackDictionaryEntry(packed)
}

interface ExpectedEntry {
  key: string
  kinds: DictionaryWordKind[]
  id: number
  verbClass?: DictionaryVerbClass | null
  adjectiveClass?: DictionaryAdjectiveClass | null
  usuallyKana?: boolean
  transitive?: boolean
}

const EXPECTED: ExpectedEntry[] = [
  { key: '赤', kinds: ['noun'], id: 2013900 },
  { key: '赤い', kinds: ['adjective'], id: 1383240, adjectiveClass: 'i' },
  { key: '青', kinds: ['noun', 'other'], id: 1381380 },
  { key: '青い', kinds: ['adjective'], id: 1381390, adjectiveClass: 'i' },
  { key: '白', kinds: ['noun'], id: 1474900 },
  { key: '白い', kinds: ['adjective'], id: 1474910, adjectiveClass: 'i' },
  { key: '黒', kinds: ['noun'], id: 1287410 },
  { key: '黒い', kinds: ['adjective'], id: 1287420, adjectiveClass: 'i' },
  { key: '色', kinds: ['noun'], id: 1357600 },
  { key: 'くもり', kinds: ['noun'], id: 1592340 },
  { key: '曇り', kinds: ['noun'], id: 1592340 },
  {
    key: 'うららか',
    kinds: ['naAdjective'],
    id: 2036250,
    adjectiveClass: 'na',
    usuallyKana: true,
  },
  {
    key: 'かろやか',
    kinds: ['naAdjective'],
    id: 1578260,
    adjectiveClass: 'na',
  },
  {
    key: 'のどか',
    kinds: ['naAdjective'],
    id: 1429840,
    adjectiveClass: 'na',
    usuallyKana: true,
  },
  { key: 'はなし', kinds: ['noun'], id: 1600900 },
  { key: '話', kinds: ['noun'], id: 1600900 },
  {
    key: '食べる',
    kinds: ['verb'],
    id: 1358280,
    verbClass: 'ichidan',
    transitive: true,
  },
  { key: '美しい', kinds: ['adjective'], id: 1486360, adjectiveClass: 'i' },
  { key: '静か', kinds: ['naAdjective'], id: 1381820, adjectiveClass: 'na' },
  {
    key: 'さくら',
    kinds: ['noun'],
    id: 1593710,
    usuallyKana: true,
  },
  { key: 'はし', kinds: ['noun'], id: 1237410 },
  {
    key: 'こう',
    kinds: ['noun', 'verb', 'adverb', 'other'],
    id: 1004310,
  },
]

describe('словарный индекс JMdict', () => {
  it('манифест совпадает с исходником и файлами', () => {
    expect(manifest.schemaVersion).toBe(2)
    expect(manifest.source.entries).toBe(219_426)
    expect(manifest.source.sha256).toBe(
      '7588faf8783b5b99f3b8da6c0e2a6219038e38369081c36a25c81b1a58bbfa32',
    )
    expect(manifest.counts.keys).toBe(Object.keys(core).length)
    expect(manifest.counts.variants).toBe(Object.keys(variants).length)
    expect(manifest.counts.readings).toBe(Object.keys(readings).length)

    const coreHash = crypto
      .createHash('sha256')
      .update(readFileSync(dataUrl('core.json')))
      .digest('hex')
    const variantsHash = crypto
      .createHash('sha256')
      .update(readFileSync(dataUrl('variants.json')))
      .digest('hex')
    const readingsHash = crypto
      .createHash('sha256')
      .update(readFileSync(dataUrl('readings.json')))
      .digest('hex')

    expect(coreHash).toBe(manifest.files.core.sha256)
    expect(variantsHash).toBe(manifest.files.variants.sha256)
    expect(readingsHash).toBe(manifest.files.readings.sha256)
  })

  it('каждая упакованная статья корректна', () => {
    const invalid: string[] = []

    for (const [key, packed] of Object.entries(core)) {
      try {
        if (!Number.isSafeInteger(packed) || packed < 0) {
          invalid.push(`${key}: not a safe integer`)
          continue
        }
        const value = unpackDictionaryEntry(packed)
        if (value.id <= 0 || value.id > ID_MASK) {
          invalid.push(`${key}: bad id ${value.id}`)
        }
        if (value.kinds.length === 0) {
          invalid.push(`${key}: no kinds`)
        }
      } catch (error) {
        invalid.push(`${key}: ${error instanceof Error ? error.message : error}`)
      }
    }

    expect(invalid).toEqual([])
  })

  it('даёт ожидаемые части речи для проверочных слов', () => {
    for (const expected of EXPECTED) {
      const value = entry(expected.key)
      expect(value.kinds, expected.key).toEqual(expected.kinds)
      expect(value.id, expected.key).toBe(expected.id)

      if (expected.verbClass !== undefined) {
        expect(value.verbClass, expected.key).toBe(expected.verbClass)
      }
      if (expected.adjectiveClass !== undefined) {
        expect(value.adjectiveClass, expected.key).toBe(expected.adjectiveClass)
      }
      if (expected.usuallyKana !== undefined) {
        expect(value.usuallyKana, expected.key).toBe(expected.usuallyKana)
      }
      if (expected.transitive !== undefined) {
        expect(value.transitive, expected.key).toBe(expected.transitive)
      }
    }
  })

  it('не смешивает редкие чтения с частотной формой', () => {
    // У 白 есть частое чтение しろ (существительное) и редкое しら.
    // Ключ 白 не должен получать часть речи редкого чтения.
    expect(entry('白').kinds).toEqual(['noun'])
    expect(entry('白').kinds).not.toContain('naAdjective')
  })

  it('хранит варианты для неоднозначных слов', () => {
    expect(variants['はし']).toEqual([1237410, 1476410, 1581610])
    expect(variants['こう']).toHaveLength(5)
    expect(variants['こう']).toContain(1004310)
    expect(variants['赤']).toBeUndefined()
  })

  it('варианты ссылаются на существующие статьи', () => {
    const invalid: string[] = []

    for (const [key, ids] of Object.entries(variants)) {
      if (!Array.isArray(ids) || ids.length < 2) {
        invalid.push(`${key}: bad variants`)
        continue
      }
      if (!core[key]) {
        invalid.push(`${key}: missing core entry`)
        continue
      }
      const primary = entry(key).id
      if (!ids.includes(primary)) {
        invalid.push(`${key}: primary ${primary} is not in variants`)
      }
      for (const id of ids) {
        if (!Number.isSafeInteger(id) || id <= 0 || id > ID_MASK) {
          invalid.push(`${key}: bad variant id ${id}`)
        }
      }
    }

    expect(invalid).toEqual([])
  })

  it('не знает слово, которого нет в словаре', () => {
    expect(core['ぱぱます']).toBeUndefined()
  })

  it('хранит корректный обратный индекс чтений', () => {
    const invalid: string[] = []
    for (const [id, forms] of Object.entries(readings)) {
      if (!/^\d+$/.test(id) || !Array.isArray(forms) || forms.length === 0) {
        invalid.push(`${id}: bad entry`)
        continue
      }
      let seenNonCommon = false
      for (const form of forms) {
        if (
          !Array.isArray(form) ||
          form.length !== 2 ||
          typeof form[0] !== 'string' ||
          !form[0] ||
          (form[1] !== 0 && form[1] !== 1)
        ) {
          invalid.push(`${id}: bad reading`)
          continue
        }
        if (form[1] === 0) seenNonCommon = true
        else if (seenNonCommon) invalid.push(`${id}: common after rare`)
      }
    }
    expect(invalid).toEqual([])
  })

  it('даёт чтения всем статьям core и variants', () => {
    const missing = new Set<string>()
    for (const packed of Object.values(core)) {
      const id = String(packed % 2 ** 24)
      if (!readings[id]) missing.add(id)
    }
    for (const ids of Object.values(variants)) {
      for (const id of ids) if (!readings[String(id)]) missing.add(String(id))
    }
    expect([...missing]).toEqual([])
  })

  it('хранит частотные чтения первыми и не смешивает редкие формы', () => {
    expect(readings['2013900']).toEqual([['あか', 1]])
    expect(readings['1474900']).toEqual([['しろ', 1]])
    expect(readings['1581610']).toEqual([
      ['はし', 1],
      ['はじ', 0],
      ['はな', 0],
    ])
    expect(readings['1584660']?.[0]).toEqual(['あした', 1])
    expect(readings['2036250']).toEqual([['うららか', 0]])
  })
})
