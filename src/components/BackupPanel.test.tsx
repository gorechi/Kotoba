// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { BackupPanel } from './BackupPanel'
import { clearImportSnapshot, setImportSnapshot } from '../lib/import-undo'
import { makeData } from '../test/factories'
import type { AutoBackupInfo, KotobaApi } from '../types'

const { store } = vi.hoisted(() => {
  const settings = { autoBackup: 'daily' as const, backupFolder: null }
  return {
    store: {
      data: { settings },
      flush: async () => true,
      resetProgress: vi.fn(),
      replaceData: vi.fn(),
      setSettings: vi.fn(),
    },
  }
})

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: { intl: 'ru-RU' },
  }),
}))

const backupInfo: AutoBackupInfo = {
  folder: 'D:\\Kotoba',
  defaultFolder: 'D:\\Kotoba',
  isCustom: false,
  frequency: 'daily',
  lastBackupAt: null,
  lastBackupPath: null,
  count: 3,
  retention: 7,
}

beforeEach(() => {
  store.replaceData.mockReset()
  clearImportSnapshot()
  window.kotoba = {
    checkAutoBackup: async () => backupInfo,
    getAutoBackupInfo: async () => backupInfo,
    createAutoBackup: async () => ({ path: 'D:\\Kotoba\\kotoba-auto.json' }),
  } as unknown as KotobaApi
})

afterEach(() => {
  cleanup()
  clearImportSnapshot()
  delete window.kotoba
})

describe('BackupPanel', () => {
  it('показывает итог создания копии рядом с кнопкой, а не над блоком', async () => {
    render(<BackupPanel />)

    fireEvent.click(screen.getByRole('button', { name: 'autoBackup.backupNow' }))

    await waitFor(() => {
      expect(document.querySelector('.backup-status')?.textContent).toContain(
        'autoBackup.created',
      )
    })

    expect(document.querySelector('.backup-now-row .backup-status')).toBeTruthy()
    expect(document.querySelector('.backup-notices')).toBeNull()
    expect(document.querySelector('.app-toast')).toBeNull()
  })

  it('показывает общую кнопку отмены импорта и возвращает снимок', () => {
    const snapshot = makeData()
    setImportSnapshot(snapshot)
    render(<BackupPanel />)

    fireEvent.click(screen.getByRole('button', { name: 'settings.undoImport' }))
    expect(store.replaceData).toHaveBeenCalledWith(snapshot)
    expect(screen.queryByRole('button', { name: 'settings.undoImport' })).toBeNull()
  })
})
