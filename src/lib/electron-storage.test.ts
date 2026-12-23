import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import { ALL_DIRTY, partsForFlags } from './storage'
import {
  makeCard,
  makeData,
  makeDayStat,
  makeDeck,
  makeSavedSession,
  makeSettings,
  makeSrs,
} from '../test/factories'

const require = createRequire(import.meta.url)
const fs = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')

interface StorageIssue {
  part: string
  kind: string
  file?: string
  backupFile?: string
  corruptFile?: string
  message?: string
}

interface ReadPartsResult {
  parts: Record<string, unknown> | null
  issues: StorageIssue[]
  blocked: boolean
}

interface StorageModule {
  FILES: Record<string, string>
  dataFile: (userDataDir: string, name: string) => string
  recoveryFile: (userDataDir: string) => string
  readParts: (userDataDir: string) => ReadPartsResult
  writeParts: (userDataDir: string, parts: Record<string, unknown>) => boolean
  readSettings: (userDataDir: string) => Record<string, unknown> | null
  readAppData: (userDataDir: string) => Record<string, unknown> | null
  readRecoveryState: (userDataDir: string) => { issues: StorageIssue[] } | null
  clearRecoveryState: (userDataDir: string) => void
}

const storage = require('../../electron/storage.cjs') as StorageModule

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kotoba-electron-storage-'))
  tempDirs.push(dir)
  return dir
}

function storedParts(data: ReturnType<typeof makeData>): Record<string, unknown> {
  return partsForFlags(data, ALL_DIRTY) as unknown as Record<string, unknown>
}

function freshStorage(): StorageModule {
  const resolved = require.resolve('../../electron/storage.cjs')
  delete require.cache[resolved]
  return require('../../electron/storage.cjs') as StorageModule
}

afterEach(() => {
  vi.restoreAllMocks()
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('Electron storage: запись и чтение частей', () => {
  it('сохраняет все части и собирает AppData с прогрессом SRS', () => {
    const dir = makeTempDir()
    const card = makeCard({
      id: 'card-1',
      deckId: 'deck-1',
      front: '水',
      srs: makeSrs({ introduced: true, interval: 7, due: 123456, reps: 5 }),
    })
    const data = makeData({
      decks: [makeDeck({ id: 'deck-1', name: 'Вода' })],
      cards: [card],
      settings: makeSettings({ theme: 'dark', newPerDay: 17 }),
      history: { '2026-12-23': makeDayStat({ reviews: 3 }) },
    })

    expect(storage.writeParts(dir, storedParts(data))).toBe(true)

    for (const part of ['content', 'settings', 'progress', 'history']) {
      expect(fs.existsSync(storage.dataFile(dir, part))).toBe(true)
    }
    expect(fs.existsSync(`${storage.dataFile(dir, 'content')}.tmp`)).toBe(false)

    const loaded = storage.readParts(dir)
    expect(loaded.blocked).toBe(false)
    expect(loaded.issues).toEqual([])
    expect(loaded.parts?.settings).toEqual(data.settings)
    expect(loaded.parts?.history).toEqual(data.history)

    const appData = storage.readAppData(dir) as {
      decks: unknown
      cards: Array<{ id: string; srs: unknown }>
      settings: unknown
      history: unknown
    }
    expect(appData.decks).toEqual(data.decks)
    expect(appData.cards[0].srs).toEqual(card.srs)
    expect(appData.settings).toEqual(data.settings)
    expect(appData.history).toEqual(data.history)
    expect(storage.readSettings(dir)).toEqual(data.settings)
  })

  it('пишет снимок сессии без .bak и позволяет его очистить', () => {
    const dir = makeTempDir()
    const session = makeSavedSession()
    const file = storage.dataFile(dir, 'session')

    expect(storage.writeParts(dir, { session })).toBe(true)
    expect(fs.existsSync(file)).toBe(true)
    expect(fs.existsSync(`${file}.bak`)).toBe(false)
    expect(storage.readParts(dir).parts?.session).toEqual(session)

    storage.writeParts(dir, { session: { ...session, pos: 0, savedAt: 3000 } })
    expect(fs.existsSync(`${file}.bak`)).toBe(false)
    expect(storage.readParts(dir).parts?.session).toMatchObject({ savedAt: 3000 })

    storage.writeParts(dir, { session: null })
    expect(storage.readParts(dir).parts?.session).toBeNull()
  })

  it('игнорирует повреждённый файл сессии без блокировки загрузки', () => {
    const dir = makeTempDir()
    storage.writeParts(dir, {
      content: { version: 1, decks: [], cards: [] },
      session: makeSavedSession(),
    })
    fs.writeFileSync(storage.dataFile(dir, 'session'), '{broken', 'utf8')

    const loaded = storage.readParts(dir)
    expect(loaded.blocked).toBe(false)
    expect(loaded.issues).toEqual([])
    expect(loaded.parts?.session).toBeUndefined()
  })

  it('пишет через временный файл и держит предыдущую версию в .bak', () => {
    const dir = makeTempDir()
    const contentFile = storage.dataFile(dir, 'content')

    storage.writeParts(dir, { content: { version: 1, marker: 'v1' } })
    expect(JSON.parse(fs.readFileSync(contentFile, 'utf8'))).toEqual({
      version: 1,
      marker: 'v1',
    })
    expect(fs.existsSync(`${contentFile}.bak`)).toBe(false)

    storage.writeParts(dir, { content: { version: 1, marker: 'v2' } })
    expect(JSON.parse(fs.readFileSync(contentFile, 'utf8'))).toEqual({
      version: 1,
      marker: 'v2',
    })
    expect(JSON.parse(fs.readFileSync(`${contentFile}.bak`, 'utf8'))).toEqual({
      version: 1,
      marker: 'v1',
    })
    expect(fs.existsSync(`${contentFile}.tmp`)).toBe(false)
  })

  it('при ошибке переименования пишет файл напрямую и убирает .tmp', () => {
    const dir = makeTempDir()
    const contentFile = storage.dataFile(dir, 'content')
    const originalRename = fs.renameSync.bind(fs)
    vi.spyOn(fs, 'renameSync').mockImplementation(((
      source: unknown,
      destination: unknown,
    ) => {
      if (String(destination) === contentFile) throw new Error('rename failed')
      return (originalRename as (a: unknown, b: unknown) => void)(source, destination)
    }) as typeof fs.renameSync)

    storage.writeParts(dir, { content: { marker: 'v1' } })
    storage.writeParts(dir, { content: { marker: 'v2' } })

    expect(JSON.parse(fs.readFileSync(contentFile, 'utf8'))).toEqual({
      marker: 'v2',
    })
    expect(JSON.parse(fs.readFileSync(`${contentFile}.bak`, 'utf8'))).toEqual({
      marker: 'v1',
    })
    expect(fs.existsSync(`${contentFile}.tmp`)).toBe(false)
  })

  it('при ошибке записи не портит старую версию и восстанавливается после перезапуска', () => {
    const dir = makeTempDir()
    const contentFile = storage.dataFile(dir, 'content')
    storage.writeParts(dir, {
      content: { version: 1, marker: 'v1' },
      progress: { c1: { interval: 3 } },
    })

    const originalRename = fs.renameSync.bind(fs)
    const originalWrite = fs.writeFileSync.bind(fs)
    vi.spyOn(fs, 'renameSync').mockImplementation(((
      source: unknown,
      destination: unknown,
    ) => {
      if (String(destination) === contentFile) throw new Error('rename failed')
      return (originalRename as (a: unknown, b: unknown) => void)(source, destination)
    }) as typeof fs.renameSync)
    vi.spyOn(fs, 'writeFileSync').mockImplementation(((
      file: unknown,
      data: unknown,
      options?: unknown,
    ) => {
      if (String(file) === contentFile) throw new Error('disk full')
      return (originalWrite as (a: unknown, b: unknown, c?: unknown) => void)(
        file,
        data,
        options,
      )
    }) as typeof fs.writeFileSync)

    expect(() =>
      storage.writeParts(dir, { content: { version: 1, marker: 'v2' } }),
    ).toThrow('disk full')

    vi.restoreAllMocks()
    expect(JSON.parse(fs.readFileSync(contentFile, 'utf8'))).toEqual({
      version: 1,
      marker: 'v1',
    })

    const restarted = freshStorage()
    const loaded = restarted.readParts(dir)
    expect(loaded.blocked).toBe(false)
    expect(loaded.parts?.content).toEqual({ version: 1, marker: 'v1' })
    expect(loaded.parts?.progress).toEqual({ c1: { interval: 3 } })
  })

  it('возвращает false для некорректных частей и чистит recovery-файлы', () => {
    const dir = makeTempDir()
    expect(storage.writeParts(dir, null as unknown as Record<string, unknown>)).toBe(false)
    fs.writeFileSync(storage.recoveryFile(dir), '{}', 'utf8')
    fs.writeFileSync(`${storage.recoveryFile(dir)}.bak`, '{}', 'utf8')
    fs.writeFileSync(`${storage.recoveryFile(dir)}.tmp`, '{}', 'utf8')

    storage.clearRecoveryState(dir)

    for (const suffix of ['', '.bak', '.tmp']) {
      expect(fs.existsSync(storage.recoveryFile(dir) + suffix)).toBe(false)
    }
  })
})

describe('Electron storage: восстановление и защита данных', () => {
  it('восстанавливает повреждённый файл из .bak и сохраняет повреждённую копию', () => {
    const dir = makeTempDir()
    const contentFile = storage.dataFile(dir, 'content')
    storage.writeParts(dir, { content: { version: 1, marker: 'v1' } })
    storage.writeParts(dir, { content: { version: 1, marker: 'v2' } })
    fs.writeFileSync(contentFile, '{broken', 'utf8')

    const loaded = storage.readParts(dir)

    expect(loaded.blocked).toBe(false)
    expect(loaded.parts?.content).toEqual({ version: 1, marker: 'v1' })
    expect(loaded.issues).toHaveLength(1)
    expect(loaded.issues[0]).toMatchObject({
      part: 'content',
      kind: 'recovered',
      file: 'kotoba-content.json',
      backupFile: 'kotoba-content.json.bak',
    })
    expect(loaded.issues[0].corruptFile).toMatch(/^kotoba-content\.json\.corrupt-/)
    const corruptFile = path.join(dir, loaded.issues[0].corruptFile as string)
    expect(fs.readFileSync(corruptFile, 'utf8')).toBe('{broken')
    expect(JSON.parse(fs.readFileSync(contentFile, 'utf8'))).toEqual({
      version: 1,
      marker: 'v1',
    })
  })

  it('восстанавливает пропавший основной файл из .bak', () => {
    const dir = makeTempDir()
    const contentFile = storage.dataFile(dir, 'content')
    storage.writeParts(dir, { content: { marker: 'v1' } })
    storage.writeParts(dir, { content: { marker: 'v2' } })
    fs.unlinkSync(contentFile)

    const loaded = storage.readParts(dir)

    expect(loaded.blocked).toBe(false)
    expect(loaded.parts?.content).toEqual({ marker: 'v1' })
    expect(loaded.issues[0]).toMatchObject({
      part: 'content',
      kind: 'recovered',
      file: 'kotoba-content.json',
      backupFile: 'kotoba-content.json.bak',
    })
    expect(loaded.issues[0].corruptFile).toBeUndefined()
  })

  it('блокирует загрузку при невосстановимом повреждении и помнит причину до исправления', () => {
    const dir = makeTempDir()
    const contentFile = storage.dataFile(dir, 'content')
    fs.writeFileSync(contentFile, '{broken', 'utf8')

    const first = storage.readParts(dir)
    expect(first.blocked).toBe(true)
    expect(first.parts).toBeNull()
    expect(first.issues[0]).toMatchObject({
      part: 'content',
      kind: 'corrupt',
      file: 'kotoba-content.json',
    })
    expect(first.issues[0].corruptFile).toMatch(/^kotoba-content\.json\.corrupt-/)
    expect(fs.existsSync(storage.recoveryFile(dir))).toBe(true)
    expect(storage.readRecoveryState(dir)?.issues).toHaveLength(1)

    const second = storage.readParts(dir)
    expect(second.blocked).toBe(true)
    expect(second.issues[0]).toMatchObject({ part: 'content', kind: 'corrupt' })

    storage.writeParts(dir, { content: { version: 1, marker: 'restored' } })
    expect(storage.readRecoveryState(dir)).toBeNull()

    const third = storage.readParts(dir)
    expect(third.blocked).toBe(false)
    expect(third.issues).toEqual([])
    expect(third.parts?.content).toEqual({ version: 1, marker: 'restored' })
  })

  it('не позволяет потерять прогресс, если content пропал', () => {
    const dir = makeTempDir()
    storage.writeParts(dir, {
      progress: { c1: { interval: 5 } },
      settings: { theme: 'dark' },
    })

    const loaded = storage.readParts(dir)

    expect(loaded.blocked).toBe(true)
    expect(loaded.parts).toMatchObject({
      progress: { c1: { interval: 5 } },
      settings: { theme: 'dark' },
    })
    expect(loaded.issues[0]).toMatchObject({
      part: 'content',
      kind: 'missing',
      file: 'kotoba-content.json',
    })
    expect(storage.readRecoveryState(dir)?.issues[0]).toMatchObject({
      part: 'content',
      kind: 'missing',
    })
  })

  it('читает старый kotoba-data.json, если новых файлов ещё нет', () => {
    const dir = makeTempDir()
    const legacy = makeData({
      decks: [makeDeck({ id: 'legacy-deck' })],
      cards: [makeCard({ id: 'legacy-card', deckId: 'legacy-deck' })],
    })
    fs.writeFileSync(storage.dataFile(dir, 'legacy'), JSON.stringify(legacy), 'utf8')

    const loaded = storage.readParts(dir)
    expect(loaded).toEqual({ parts: { legacy }, issues: [], blocked: false })
    expect(storage.readAppData(dir)).toEqual(legacy)
  })

  it('блокирует загрузку при повреждённом legacy-файле', () => {
    const dir = makeTempDir()
    fs.writeFileSync(storage.dataFile(dir, 'legacy'), '{broken', 'utf8')

    const loaded = storage.readParts(dir)

    expect(loaded.blocked).toBe(true)
    expect(loaded.parts).toBeNull()
    expect(loaded.issues[0]).toMatchObject({
      part: 'legacy',
      kind: 'corrupt',
      file: 'kotoba-data.json',
    })
  })

  it('не блокирует загрузку из-за повреждённых настроек', () => {
    const dir = makeTempDir()
    storage.writeParts(dir, {
      content: { version: 1, decks: [], cards: [] },
      settings: { theme: 'light' },
    })
    fs.writeFileSync(storage.dataFile(dir, 'settings'), '{broken', 'utf8')

    const loaded = storage.readParts(dir)

    expect(loaded.blocked).toBe(false)
    expect(loaded.parts?.content).toEqual({ version: 1, decks: [], cards: [] })
    expect(loaded.parts?.settings).toBeUndefined()
    expect(loaded.issues[0]).toMatchObject({
      part: 'settings',
      kind: 'corrupt',
      file: 'kotoba-settings.json',
    })
  })
})
