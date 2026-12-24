// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { KanaMap } from './KanaMap'
import { makeData } from '../test/factories'
import type { AppData } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown as AppData,
    update: vi.fn(),
    setSettings: vi.fn(),
    trackWork: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

beforeEach(() => {
  store.data = makeData({ cards: [] })
  store.update.mockClear()
  store.setSettings.mockClear()
  store.trackWork.mockClear()
})

afterEach(cleanup)

describe('KanaMap: режим мнемоник', () => {
  it('переключает нажатое состояние, не меняя текст кнопки', () => {
    render(<KanaMap onStudyCard={() => {}} />)

    const toggle = screen.getByRole('button', { name: 'kanaMap.editMnemonics' })
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(toggle.classList.contains('active')).toBe(false)

    fireEvent.click(toggle)

    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(toggle.classList.contains('active')).toBe(true)
    expect(toggle.textContent).toBe('kanaMap.editMnemonics')

    fireEvent.click(toggle)

    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(toggle.classList.contains('active')).toBe(false)
    expect(toggle.textContent).toBe('kanaMap.editMnemonics')
  })
})
