import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync } from 'fflate'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = path.join(ROOT, 'src', 'data')
const OUT_JSON = path.join(OUT_DIR, 'kanji-readings.json')
const OUT_MANIFEST = path.join(OUT_DIR, 'kanji-readings.manifest.json')
const CACHE = path.join(ROOT, '.cache', 'kanjidic2-en.json.zip')

const SOURCE = {
  name: 'kanjidic2-en',
  url: 'https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261208010459/kanjidic2-en-3.6.2%2B20261208010459.json.zip',
  sha256:
    'bc0cafddc7d96d3ea13349b686f16a7b82241ff48f8e683c6a1939989b1ff8ae',
  dictVersion: '3.6.2',
  dictDate: '2026-12-07',
  license: 'CC BY-SA 4.0',
  attribution: 'KANJIDIC2, Electronic Dictionary Research and Development Group',
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

function toHiragana(value) {
  return value.replace(/[\u30a1-\u30f6]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0x60),
  )
}

/** Убираем точки и дефисы KANJIDIC2: `しら.べる` → `しらべる`, `-び` → `び`. */
function normalizeReading(value) {
  return toHiragana(value).replace(/[.\-\s・]/g, '').trim()
}

async function loadSource() {
  if (fs.existsSync(CACHE)) {
    const buffer = fs.readFileSync(CACHE)
    if (sha256(buffer) === SOURCE.sha256) return buffer
  }

  const response = await fetch(SOURCE.url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(120_000),
  })
  if (!response.ok) {
    throw new Error(`Could not download KANJIDIC2: HTTP ${response.status}`)
  }
  const buffer = Buffer.from(await response.arrayBuffer())
  if (sha256(buffer) !== SOURCE.sha256) {
    throw new Error('KANJIDIC2 source checksum mismatch')
  }
  fs.mkdirSync(path.dirname(CACHE), { recursive: true })
  fs.writeFileSync(CACHE, buffer)
  return buffer
}

function readArchive(buffer) {
  const files = unzipSync(new Uint8Array(buffer))
  const jsonName = Object.keys(files).find((name) => name.endsWith('.json'))
  if (!jsonName) throw new Error('KANJIDIC2 archive has no JSON file')
  return JSON.parse(Buffer.from(files[jsonName]).toString('utf8'))
}

async function main() {
  const source = await loadSource()
  const data = readArchive(source)
  const readings = {}

  for (const character of data.characters ?? []) {
    const literal = character.literal
    if (!literal) continue
    const entry = {}
    for (const group of character.readingMeaning?.groups ?? []) {
      for (const reading of group.readings ?? []) {
        const type =
          reading.type === 'ja_on'
            ? 'on'
            : reading.type === 'ja_kun'
              ? 'kun'
              : reading.type === 'nanori'
                ? 'nanori'
                : null
        if (!type) continue
        const value = normalizeReading(String(reading.value ?? ''))
        if (!value) continue
        const list = entry[type] ?? (entry[type] = [])
        if (!list.includes(value)) list.push(value)
      }
    }
    if (Object.keys(entry).length > 0) readings[literal] = entry
  }

  const json = `${JSON.stringify(readings)}\n`
  fs.writeFileSync(OUT_JSON, json)

  const manifest = {
    generator: 'scripts/build-kanji-readings.mjs',
    generatedAt: new Date().toISOString(),
    source: {
      name: SOURCE.name,
      url: SOURCE.url,
      sha256: SOURCE.sha256,
      dictVersion: SOURCE.dictVersion,
      dictDate: SOURCE.dictDate,
      license: SOURCE.license,
      attribution: SOURCE.attribution,
    },
    counts: {
      kanji: Object.keys(readings).length,
    },
    files: {
      readings: {
        bytes: Buffer.byteLength(json),
        sha256: sha256(Buffer.from(json)),
      },
    },
  }
  fs.writeFileSync(OUT_MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)

  console.log('KANJIDIC2 readings built', {
    kanji: manifest.counts.kanji,
    bytes: manifest.files.readings.bytes,
    out: path.relative(ROOT, OUT_JSON),
  })
}

await main()
