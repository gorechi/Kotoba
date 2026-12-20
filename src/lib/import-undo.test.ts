import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeData } from '../test/factories'
import {
  clearImportSnapshot,
  getImportSnapshot,
  setImportSnapshot,
  subscribeImportSnapshot,
} from './import-undo'

afterEach(clearImportSnapshot)

describe('import-undo', () => {
  it('хранит один снимок и уведомляет подписчиков', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeImportSnapshot(listener)
    const first = makeData()
    const second = makeData()

    setImportSnapshot(first)
    expect(getImportSnapshot()).toBe(first)
    setImportSnapshot(second)
    expect(getImportSnapshot()).toBe(second)
    expect(listener).toHaveBeenCalledTimes(2)

    clearImportSnapshot()
    expect(getImportSnapshot()).toBeNull()
    expect(listener).toHaveBeenCalledTimes(3)

    clearImportSnapshot()
    expect(listener).toHaveBeenCalledTimes(3)
    unsubscribe()
  })

  it('возвращает null до первого импорта', () => {
    expect(getImportSnapshot()).toBeNull()
  })
})
