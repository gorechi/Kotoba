import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import { ALL_DIRTY, partsForFlags } from './storage'
import { applyBackup } from './backup'
import {
  clearImportSnapshot,
  getImportSnapshot,
  setImportSnapshot,
} from './import-undo'
import { makeCard, makeData, makeDeck, makeSrs } from '../test/factories'

const require = createRequire(import.meta.url)
const fs = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')

interface BackupResult {
  path?: string
  createdAt?: number
  error?: string
}

interface AutoBackupInfo {
  folder: string
  defaultFolder: string
  isCustom: boolean
  frequency: string
  lastBackupAt: number | null
  lastBackupPath: string | null
  count: number
  retention: number
}

interface BackupModule {
  AUTO_BACKUP_RETENTION: number
  backupBeforeImport: (userDataDir: string, data: unknown, date?: Date) => string
  mergeSettings: (stored: unknown, override: unknown) => Record<string, unknown> | null
  resolveBackupFolder: (userDataDir: string, settings: unknown) => string
  getAutoBackupInfo: (userDataDir: string, settings: unknown) => AutoBackupInfo
  isAutoBackupDue: (settings: unknown, info: AutoBackupInfo, now?: number) => boolean
  createAutoBackup: (
    userDataDir: string,
    settings: unknown,
    date?: Date,
  ) => BackupResult
  createOnCloseBackup: (userDataDir: string, date?: Date) => BackupResult | null
  checkScheduledBackup: (
    userDataDir: string,
    settingsOverride?: unknown,
    now?: number,
  ) => BackupResult & { skipped?: boolean; info: AutoBackupInfo }
}

const storage = require('../../electron/storage.cjs') as {
  writeParts: (userDataDir: string, parts: Record<string, unknown>) => boolean
  readAppData: (userDataDir: string) => Record<string, unknown> | null
}
const backup = require('../../electron/backup.cjs') as BackupModule

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kotoba-electron-backup-'))
  tempDirs.push(dir)
  return dir
}

function writeStoredData(dir: string): ReturnType<typeof makeData> {
  const data = makeData({
    decks: [makeDeck({ id: 'deck-1', name: 'Тест' })],
    cards: [
      makeCard({
        id: 'card-1',
        deckId: 'deck-1',
        front: '水',
        srs: makeSrs({ introduced: true, interval: 4, due: 42 }),
      }),
    ],
    settings: { ...makeData().settings, autoBackup: 'on-close' },
  })
  storage.writeParts(dir, partsForFlags(data, ALL_DIRTY) as unknown as Record<string, unknown>)
  return data
}

afterEach(() => {
  vi.restoreAllMocks()
  clearImportSnapshot()
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('Electron backup: копия перед импортом', () => {
  it('сохраняет снимок с отметкой времени и не перезаписывает существующий файл', () => {
    const dir = makeTempDir()
    const data = makeData({
      cards: [makeCard({ id: 'card-1', front: '水' })],
      createdAt: 10,
    })
    const date = new Date(2026, 11, 23, 12, 34, 56)

    const first = backup.backupBeforeImport(dir, data, date)
    expect(path.basename(first)).toBe(
      'kotoba-before-import-2026-12-23-123456.json',
    )
    expect(path.dirname(first)).toBe(path.join(dir, 'backups'))
    expect(JSON.parse(fs.readFileSync(first, 'utf8'))).toEqual(data)

    const second = backup.backupBeforeImport(
      dir,
      { ...data, createdAt: 20 },
      date,
    )
    expect(path.basename(second)).toBe(
      'kotoba-before-import-2026-12-23-123456-1.json',
    )
    expect(JSON.parse(fs.readFileSync(second, 'utf8')).createdAt).toBe(20)
    expect(first).not.toBe(second)
  })

  it('отклоняет пустые данные и не оставляет файл при ошибке записи', () => {
    const dir = makeTempDir()
    expect(() => backup.backupBeforeImport(dir, null)).toThrow(
      'Invalid backup data',
    )
    expect(fs.existsSync(path.join(dir, 'backups'))).toBe(false)

    fs.writeFileSync(path.join(dir, 'backups'), 'not a folder', 'utf8')
    expect(() =>
      backup.backupBeforeImport(
        dir,
        makeData(),
        new Date(2026, 11, 23, 12, 34, 56),
      ),
    ).toThrow()
    expect(fs.statSync(path.join(dir, 'backups')).isFile()).toBe(true)
  })

  it('пробрасывает ошибку записи копии и не оставляет файл', () => {
    const dir = makeTempDir()
    const originalWrite = fs.writeFileSync.bind(fs)
    vi.spyOn(fs, 'writeFileSync').mockImplementation(((
      file: unknown,
      data: unknown,
      options?: unknown,
    ) => {
      if (String(file).includes('kotoba-before-import-')) {
        throw new Error('disk full')
      }
      return (originalWrite as (a: unknown, b: unknown, c?: unknown) => void)(
        file,
        data,
        options,
      )
    }) as typeof fs.writeFileSync)

    expect(() =>
      backup.backupBeforeImport(
        dir,
        makeData(),
        new Date(2026, 11, 23, 12, 34, 56),
      ),
    ).toThrow('disk full')

    vi.restoreAllMocks()
    const backupsDir = path.join(dir, 'backups')
    expect(fs.existsSync(backupsDir)).toBe(true)
    expect(fs.readdirSync(backupsDir)).toEqual([])
  })

  it('позволяет вернуть исходные данные из копии после импорта', () => {
    const dir = makeTempDir()
    const before = makeData({
      decks: [makeDeck({ id: 'deck-before', name: 'До' })],
      cards: [makeCard({ id: 'card-before', deckId: 'deck-before', front: '水' })],
    })
    const after = makeData({
      decks: [makeDeck({ id: 'deck-after', name: 'После' })],
      cards: [makeCard({ id: 'card-after', deckId: 'deck-after', front: '火' })],
    })
    const file = backup.backupBeforeImport(
      dir,
      before,
      new Date(2026, 11, 23, 10, 0, 0),
    )
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))

    setImportSnapshot(before)
    expect(getImportSnapshot()).toBe(before)

    const restored = applyBackup(after, raw, 'replace')
    expect(restored.cards.some((card) => card.id === 'card-before')).toBe(true)
    expect(restored.cards.some((card) => card.id === 'card-after')).toBe(false)
    expect(restored.decks.some((deck) => deck.id === 'deck-before')).toBe(true)
    expect(restored.decks.some((deck) => deck.id === 'deck-after')).toBe(false)

    clearImportSnapshot()
    expect(getImportSnapshot()).toBeNull()
  })
})

describe('Electron backup: автоматические копии', () => {
  it('создаёт авто-копию из сохранённых данных и учитывает коллизии имён', () => {
    const dir = makeTempDir()
    const data = writeStoredData(dir)
    const settings = { autoBackup: 'daily', backupFolder: null }
    const date = new Date(2026, 11, 23, 9, 0, 0)

    const result = backup.createAutoBackup(dir, settings, date)
    expect(result.error).toBeUndefined()
    expect(path.basename(result.path as string)).toBe(
      'kotoba-auto-2026-12-23-090000.json',
    )
    const saved = JSON.parse(fs.readFileSync(result.path as string, 'utf8'))
    expect(saved.decks).toEqual(data.decks)
    expect(saved.cards[0]).toMatchObject({
      id: 'card-1',
      srs: data.cards[0].srs,
    })

    const info = backup.getAutoBackupInfo(dir, settings)
    expect(info).toMatchObject({
      folder: path.join(dir, 'backups'),
      defaultFolder: path.join(dir, 'backups'),
      isCustom: false,
      frequency: 'daily',
      lastBackupPath: result.path,
      count: 1,
      retention: backup.AUTO_BACKUP_RETENTION,
    })
    expect(typeof info.lastBackupAt).toBe('number')

    const second = backup.createAutoBackup(dir, settings, date)
    expect(path.basename(second.path as string)).toBe(
      'kotoba-auto-2026-12-23-090000-1.json',
    )
    expect(backup.getAutoBackupInfo(dir, settings).count).toBe(2)
  })

  it('возвращает ошибку, если данные ещё нельзя прочитать', () => {
    const dir = makeTempDir()
    const result = backup.createAutoBackup(dir, {
      autoBackup: 'daily',
      backupFolder: null,
    })

    expect(result.error).toBe('Data is not readable right now')
    expect(fs.existsSync(path.join(dir, 'backups'))).toBe(false)
  })

  it('хранит только последние 7 авто-копий', () => {
    const dir = makeTempDir()
    writeStoredData(dir)
    const folder = path.join(dir, 'backups')
    fs.mkdirSync(folder, { recursive: true })
    const oldFiles: string[] = []
    const oldBase = Date.now() - 10 * 86_400_000
    for (let index = 0; index < 8; index += 1) {
      const file = path.join(
        folder,
        `kotoba-auto-2026-12-01-00000${index}.json`,
      )
      fs.writeFileSync(file, '{}', 'utf8')
      const time = new Date(oldBase + index * 3_600_000)
      fs.utimesSync(file, time, time)
      oldFiles.push(file)
    }

    const result = backup.createAutoBackup(
      dir,
      { autoBackup: 'daily', backupFolder: null },
      new Date(2026, 11, 23, 10, 0, 0),
    )

    const info = backup.getAutoBackupInfo(dir, {
      autoBackup: 'daily',
      backupFolder: null,
    })
    expect(info.count).toBe(backup.AUTO_BACKUP_RETENTION)
    expect(fs.existsSync(oldFiles[0])).toBe(false)
    expect(fs.existsSync(oldFiles[1])).toBe(false)
    expect(fs.existsSync(oldFiles[7])).toBe(true)
    expect(fs.existsSync(result.path as string)).toBe(true)
  })

  it('делает копию при закрытии только с режимом on-close', () => {
    const dir = makeTempDir()
    writeStoredData(dir)

    const created = backup.createOnCloseBackup(
      dir,
      new Date(2026, 11, 23, 18, 0, 0),
    )
    expect(created?.path).toBeTruthy()

    storage.writeParts(dir, {
      settings: { ...makeData().settings, autoBackup: 'never' },
    })
    expect(backup.createOnCloseBackup(dir)).toBeNull()
  })

  it('проверяет расписание и не дублирует копию в один день', () => {
    const dir = makeTempDir()
    writeStoredData(dir)
    const settings = { autoBackup: 'daily', backupFolder: null }
    const now = new Date(2026, 11, 23, 12, 0, 0).getTime()

    const first = backup.checkScheduledBackup(dir, settings, now)
    expect(first.skipped).toBeUndefined()
    expect(first.path).toBeTruthy()
    expect(first.info.count).toBe(1)
    const stamp = new Date(now)
    fs.utimesSync(first.path as string, stamp, stamp)
    const firstInfo = backup.getAutoBackupInfo(dir, settings)

    const sameDay = backup.checkScheduledBackup(dir, settings, now + 1000)
    expect(sameDay.skipped).toBe(true)
    expect(firstInfo.count).toBe(1)

    const tomorrow = backup.checkScheduledBackup(
      dir,
      settings,
      new Date(2026, 11, 24, 12, 0, 0).getTime(),
    )
    expect(tomorrow.skipped).toBeUndefined()
    expect(tomorrow.path).toBeTruthy()
    expect(tomorrow.info.count).toBe(2)

    const never = backup.checkScheduledBackup(
      dir,
      { autoBackup: 'never', backupFolder: null },
      new Date(2026, 11, 25, 12, 0, 0).getTime(),
    )
    expect(never.skipped).toBe(true)
  })

  it('поддерживает относительную и абсолютную пользовательскую папку', () => {
    const dir = makeTempDir()
    expect(
      backup.resolveBackupFolder(dir, { backupFolder: 'my-backups' }),
    ).toBe(path.resolve(dir, 'my-backups'))
    const absolute = path.join(dir, 'absolute-backups')
    expect(backup.resolveBackupFolder(dir, { backupFolder: absolute })).toBe(
      absolute,
    )
    expect(backup.resolveBackupFolder(dir, { backupFolder: '   ' })).toBe(
      path.join(dir, 'backups'),
    )
  })
})
