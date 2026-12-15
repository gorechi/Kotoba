import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'
import { unzipSync } from 'fflate'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_OUT = path.join(ROOT, 'src', 'data', 'dictionary')

const SOURCE = {
  repo: 'https://github.com/scriptin/jmdict-simplified',
  release: '3.6.2+20261208010459',
  fileName: 'jmdict-eng-3.6.2+20261208010459.json.zip',
  url: 'https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261208010459/jmdict-eng-3.6.2%2B20261208010459.json.zip',
  sha256:
    '7588faf8783b5b99f3b8da6c0e2a6219038e38369081c36a25c81b1a58bbfa32',
  dictDate: '2026-12-07',
  entries: 219_426,
  license: 'CC BY-SA 4.0',
}

const KIND_BITS = {
  noun: 1 << 0,
  verb: 1 << 1,
  adjective: 1 << 2,
  naAdjective: 1 << 3,
  adverb: 1 << 4,
  other: 1 << 5,
}

const VERB_CLASS_BITS = {
  godan: 1,
  ichidan: 2,
  suru: 3,
  kuru: 4,
  irregular: 5,
  mixed: 6,
}

const ADJECTIVE_CLASS_BITS = {
  i: 1,
  na: 2,
  mixed: 3,
}

const MISC_FLAGS = [
  'arch',
  'rare',
  'col',
  'sl',
  'vulg',
  'obs',
  'dated',
  'hist',
  'hon',
  'pol',
  'derog',
  'net-sl',
  'joc',
  'poem',
]

const ID_SHIFT = 24
const ID_MASK = 2 ** ID_SHIFT - 1
const FLAG_COMMON = 1 << 0
const FLAG_UK = 1 << 1
const FLAG_TRANSITIVE = 1 << 2
const FLAG_INTRANSITIVE = 1 << 3
const MISC_SHIFT = 4
const CORE_BITS = 29

function arg(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

function gzipSize(buffer) {
  return zlib.gzipSync(buffer).length
}

function brotliSize(buffer) {
  return zlib.brotliCompressSync(buffer, {
    params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 },
  }).length
}

function kindForPos(pos) {
  if (
    pos === 'n' ||
    pos === 'n-adv' ||
    pos === 'num' ||
    pos === 'ctr' ||
    pos === 'pn'
  ) {
    return 'noun'
  }
  // の-adjective behaves like a noun for our templates; it is not a な-adjective.
  if (pos === 'adj-no') return 'noun'
  if (pos === 'adj-i' || pos === 'adj-ix') return 'adjective'
  if (pos === 'adj-na') return 'naAdjective'
  if (pos === 'adv' || pos === 'adv-to') return 'adverb'
  if (pos === 'n-suf' || pos === 'n-pref' || pos === 'pref' || pos === 'suf') {
    return 'other'
  }
  if (pos === 'vt' || pos === 'vi') return null
  if (pos === 'vn') return 'other'
  if (pos.startsWith('v')) return 'verb'
  return 'other'
}

function verbClassForPos(pos) {
  if (pos === 'v1' || pos === 'v1-s') return 'ichidan'
  if (pos === 'vs' || pos === 'vs-s' || pos === 'vs-i' || pos === 'vs-c') {
    return 'suru'
  }
  if (pos === 'vk') return 'kuru'
  if (pos === 'vz' || pos === 'vr' || pos === 'v-unspec') return 'irregular'
  if (pos.startsWith('v5')) return 'godan'
  if (pos.startsWith('v4') || pos.startsWith('v2')) return 'irregular'
  return null
}

function adjectiveClassForPos(pos) {
  if (pos === 'adj-i' || pos === 'adj-ix') return 'i'
  if (pos === 'adj-na') return 'na'
  return null
}

function wordInfo(word) {
  const info = {
    kinds: new Set(),
    verbClasses: new Set(),
    adjectiveClasses: new Set(),
    transitive: false,
    intransitive: false,
    misc: new Set(),
  }

  for (const sense of word.sense ?? []) {
    for (const pos of sense.partOfSpeech ?? []) {
      if (pos === 'vt') info.transitive = true
      if (pos === 'vi') info.intransitive = true
      const kind = kindForPos(pos)
      if (kind) info.kinds.add(kind)
      const verbClass = verbClassForPos(pos)
      if (verbClass) info.verbClasses.add(verbClass)
      const adjectiveClass = adjectiveClassForPos(pos)
      if (adjectiveClass) info.adjectiveClasses.add(adjectiveClass)
    }
    for (const tag of sense.misc ?? []) info.misc.add(tag)
  }

  return info
}

/**
 * Чтения статьи для обратного индекса «статья → чтения».
 * Частотные формы идут первыми; поисковые пометки `sk` не считаем чтениями.
 */
function wordReadings(word) {
  const byKana = new Map()
  let index = 0
  for (const form of word.kana ?? []) {
    const text = form.text?.trim()
    if (!text) continue
    if ((form.tags ?? []).includes('sk')) continue
    const common = Boolean(form.common)
    if (!byKana.has(text)) {
      byKana.set(text, { kana: text, common, index })
      index += 1
    } else if (common) {
      byKana.get(text).common = true
    }
  }
  return [...byKana.values()]
    .sort(
      (a, b) =>
        Number(b.common) - Number(a.common) || a.index - b.index,
    )
    .map(({ kana, common }) => [kana, common ? 1 : 0])
}

function effectiveEntryIds(bucket) {
  return bucket.common.length > 0 ? bucket.common : bucket.all
}

function packValue(info, common, primaryId) {
  let kinds = 0
  for (const kind of info.kinds) kinds |= KIND_BITS[kind] ?? 0
  if (kinds === 0) kinds = KIND_BITS.other

  let verbClass = 0
  if (info.verbClasses.size === 1) {
    verbClass = VERB_CLASS_BITS[[...info.verbClasses][0]] ?? 0
  } else if (info.verbClasses.size > 1) {
    verbClass = VERB_CLASS_BITS.mixed
  }

  let adjectiveClass = 0
  if (info.adjectiveClasses.size === 1) {
    adjectiveClass = ADJECTIVE_CLASS_BITS[[...info.adjectiveClasses][0]] ?? 0
  } else if (info.adjectiveClasses.size > 1) {
    adjectiveClass = ADJECTIVE_CLASS_BITS.mixed
  }

  let flags = 0
  if (common) flags |= FLAG_COMMON
  if (info.misc.has('uk')) flags |= FLAG_UK
  if (info.transitive) flags |= FLAG_TRANSITIVE
  if (info.intransitive) flags |= FLAG_INTRANSITIVE
  for (let i = 0; i < MISC_FLAGS.length; i += 1) {
    if (info.misc.has(MISC_FLAGS[i])) flags |= 1 << (MISC_SHIFT + i)
  }

  const core = kinds | (verbClass << 6) | (adjectiveClass << 9) | (flags << 11)
  if (!Number.isSafeInteger(core) || core >= 2 ** CORE_BITS) {
    throw new Error(`Core value does not fit the schema: ${core}`)
  }
  if (!Number.isSafeInteger(primaryId) || primaryId <= 0 || primaryId > ID_MASK) {
    throw new Error(`Dictionary entry id does not fit the schema: ${primaryId}`)
  }

  const packed = core * 2 ** ID_SHIFT + primaryId
  if (!Number.isSafeInteger(packed)) {
    throw new Error(`Packed value is not a safe integer: ${packed}`)
  }
  return packed
}

async function readZip(zipBuffer, input) {
  if (sha256(zipBuffer) !== SOURCE.sha256) {
    throw new Error(
      `Source SHA256 mismatch: expected ${SOURCE.sha256}, got ${sha256(zipBuffer)}`,
    )
  }
  const files = unzipSync(new Uint8Array(zipBuffer))
  const jsonName = Object.keys(files).find((name) => name.endsWith('.json'))
  if (!jsonName) throw new Error('The source archive has no JSON file')
  const json = Buffer.from(files[jsonName]).toString('utf8')
  return {
    json,
    input,
    sourceZipVerified: true,
    sourceJsonName: jsonName,
  }
}

async function loadSource() {
  const sourcePath = arg('--source')
  const zipPath = arg('--zip')

  if (sourcePath && zipPath) {
    throw new Error('Use either --source or --zip, not both')
  }

  if (sourcePath) {
    return {
      json: fs.readFileSync(path.resolve(sourcePath), 'utf8'),
      input: 'local-json',
      sourceZipVerified: false,
      sourceJsonName: path.basename(sourcePath),
    }
  }

  if (zipPath) {
    return readZip(fs.readFileSync(path.resolve(zipPath)), 'zip')
  }

  const response = await fetch(SOURCE.url, { redirect: 'follow' })
  if (!response.ok) {
    throw new Error(`Could not download the dictionary: HTTP ${response.status}`)
  }
  const buffer = Buffer.from(await response.arrayBuffer())
  return readZip(buffer, 'download')
}

async function main() {
  const outDir = path.resolve(arg('--out') ?? DEFAULT_OUT)
  const loaded = await loadSource()
  const data = JSON.parse(loaded.json)

  if (data.version !== '3.6.2') {
    throw new Error(`Unexpected JMdict version: ${data.version}`)
  }
  if (data.dictDate !== SOURCE.dictDate) {
    throw new Error(`Unexpected JMdict date: ${data.dictDate}`)
  }
  if (!Array.isArray(data.words) || data.words.length !== SOURCE.entries) {
    throw new Error(
      `Unexpected entry count: ${Array.isArray(data.words) ? data.words.length : 0}`,
    )
  }

  const entries = new Map()
  const keys = new Map()
  const readingsById = new Map()

  for (const word of data.words) {
    const info = wordInfo(word)
    entries.set(String(word.id), info)
    const wordReadingForms = wordReadings(word)
    if (wordReadingForms.length > 0) {
      readingsById.set(String(word.id), wordReadingForms)
    }

    const forms = [
      ...(word.kanji ?? []).map((form) => ({
        text: form.text,
        common: Boolean(form.common),
      })),
      ...(word.kana ?? []).map((form) => ({
        text: form.text,
        common: Boolean(form.common),
      })),
    ]

    for (const form of forms) {
      if (!form.text) continue
      let bucket = keys.get(form.text)
      if (!bucket) {
        bucket = { common: [], all: [] }
        keys.set(form.text, bucket)
      }
      bucket.all.push(String(word.id))
      if (form.common) bucket.common.push(String(word.id))
    }
  }

  const core = {}
  const variants = {}

  for (const [key, bucket] of keys) {
    const ids = effectiveEntryIds(bucket)
    if (ids.length === 0) continue

    const combined = {
      kinds: new Set(),
      verbClasses: new Set(),
      adjectiveClasses: new Set(),
      transitive: false,
      intransitive: false,
      misc: new Set(),
    }

    for (const id of ids) {
      const info = entries.get(id)
      if (!info) continue
      for (const kind of info.kinds) combined.kinds.add(kind)
      for (const cls of info.verbClasses) combined.verbClasses.add(cls)
      for (const cls of info.adjectiveClasses) combined.adjectiveClasses.add(cls)
      if (info.transitive) combined.transitive = true
      if (info.intransitive) combined.intransitive = true
      for (const tag of info.misc) combined.misc.add(tag)
    }

    const primaryId = Number(ids[0])
    core[key] = packValue(combined, bucket.common.length > 0, primaryId)

    if (ids.length > 1) {
      variants[key] = ids.map(Number).sort((a, b) => a - b)
    }
  }

  const usedIds = new Set()
  for (const packed of Object.values(core)) {
    usedIds.add(packed % 2 ** ID_SHIFT)
  }
  for (const ids of Object.values(variants)) {
    for (const id of ids) usedIds.add(id)
  }
  const readings = {}
  for (const [id, forms] of readingsById) {
    if (usedIds.has(Number(id))) readings[id] = forms
  }

  const coreJson = JSON.stringify(core)
  const variantsJson = JSON.stringify(variants)
  const readingsJson = JSON.stringify(readings)
  const coreBuffer = Buffer.from(coreJson)
  const variantsBuffer = Buffer.from(variantsJson)
  const readingsBuffer = Buffer.from(readingsJson)

  fs.mkdirSync(outDir, { recursive: true })
  fs.writeFileSync(path.join(outDir, 'core.json'), coreBuffer)
  fs.writeFileSync(path.join(outDir, 'variants.json'), variantsBuffer)
  fs.writeFileSync(path.join(outDir, 'readings.json'), readingsBuffer)

  const manifest = {
    schemaVersion: 2,
    generator: 'scripts/build-pos-dictionary.mjs',
    generatedAt: new Date().toISOString(),
    source: {
      repo: SOURCE.repo,
      release: SOURCE.release,
      file: SOURCE.fileName,
      url: SOURCE.url,
      sha256: SOURCE.sha256,
      input: loaded.input,
      zipVerified: loaded.sourceZipVerified,
      jsonName: loaded.sourceJsonName,
      dictVersion: data.version,
      dictDate: data.dictDate,
      entries: data.words.length,
      license: SOURCE.license,
    },
    packing: {
      idShift: ID_SHIFT,
      idMask: ID_MASK,
      coreBits: CORE_BITS,
      miscFlags: MISC_FLAGS,
    },
    counts: {
      keys: Object.keys(core).length,
      variants: Object.keys(variants).length,
      readings: Object.keys(readings).length,
    },
    files: {
      core: {
        file: 'core.json',
        bytes: coreBuffer.length,
        sha256: sha256(coreBuffer),
        gzipBytes: gzipSize(coreBuffer),
        brotliBytes: brotliSize(coreBuffer),
      },
      variants: {
        file: 'variants.json',
        bytes: variantsBuffer.length,
        sha256: sha256(variantsBuffer),
        gzipBytes: gzipSize(variantsBuffer),
        brotliBytes: brotliSize(variantsBuffer),
      },
      readings: {
        file: 'readings.json',
        bytes: readingsBuffer.length,
        sha256: sha256(readingsBuffer),
        gzipBytes: gzipSize(readingsBuffer),
        brotliBytes: brotliSize(readingsBuffer),
      },
    },
  }

  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
  )

  console.log(
    JSON.stringify(
      {
        sourceEntries: data.words.length,
        keys: manifest.counts.keys,
        variants: manifest.counts.variants,
        coreBytes: coreBuffer.length,
        coreGzipBytes: manifest.files.core.gzipBytes,
        coreBrotliBytes: manifest.files.core.brotliBytes,
        variantsBytes: variantsBuffer.length,
        readings: manifest.counts.readings,
        readingsBytes: readingsBuffer.length,
        outDir,
      },
      null,
      2,
    ),
  )
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
