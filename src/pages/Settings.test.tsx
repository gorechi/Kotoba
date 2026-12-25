// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Settings } from './Settings'
import { makeData, makeSettings } from '../test/factories'
import type { UpdateState } from '../lib/updates'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown,
    setSettings: vi.fn(),
    update: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: { intl: 'en-US' },
    locales: [],
    language: 'en',
    setLanguage: vi.fn(),
  }),
}))

vi.mock('../lib/tts', () => ({
  getJapaneseVoices: vi.fn().mockResolvedValue([]),
  speakJa: vi.fn(),
}))

const UPDATE: UpdateState = { status: 'idle', currentVersion: '1.14.1' }

function renderSettings() {
  return render(
    <Settings
      onStartTour={vi.fn()}
      onOpenTtsHelp={vi.fn()}
      update={UPDATE}
      updateChecking={false}
      onCheckUpdates={vi.fn()}
    />,
  )
}

beforeEach(() => {
  store.data = makeData({})
})

afterEach(() => {
  cleanup()
  store.setSettings.mockClear()
  store.update.mockClear()
})

describe('Settings tabs', () => {
  it('по умолчанию открывает вкладку приложения', () => {
    renderSettings()

    expect(
      screen.getByRole('tab', { name: 'settings.tabApp' }).getAttribute('aria-selected'),
    ).toBe('true')
    expect(document.querySelector('.settings-grid')?.getAttribute('data-settings-tab')).toBe(
      'app',
    )
  })

  it('переключает вкладки кликом', () => {
    renderSettings()

    fireEvent.click(screen.getByRole('tab', { name: 'settings.tabLearning' }))

    expect(
      screen.getByRole('tab', { name: 'settings.tabLearning' }).getAttribute(
        'aria-selected',
      ),
    ).toBe('true')
    expect(document.querySelector('.settings-grid')?.getAttribute('data-settings-tab')).toBe(
      'learning',
    )
  })

  it('переключает вкладки стрелками', () => {
    renderSettings()

    fireEvent.keyDown(screen.getByRole('tab', { name: 'settings.tabApp' }), {
      key: 'ArrowRight',
    })

    expect(document.querySelector('.settings-grid')?.getAttribute('data-settings-tab')).toBe(
      'learning',
    )
  })

  it('переключает режим фуриганы', () => {
    renderSettings()
    fireEvent.click(screen.getByRole('tab', { name: 'settings.tabLearning' }))
    fireEvent.click(screen.getByRole('button', { name: 'settings.furiganaButton' }))

    expect(store.setSettings).toHaveBeenCalledWith({ furigana: 'button' })
  })

  it('включает фуригану только над неизученными кандзи', () => {
    renderSettings()
    fireEvent.click(screen.getByRole('tab', { name: 'settings.tabLearning' }))
    const checkbox = screen.getByRole('checkbox', {
      name: 'settings.furiganaUnknownOnly',
    }) as HTMLInputElement

    expect(checkbox.checked).toBe(false)
    fireEvent.click(checkbox)
    expect(store.setSettings).toHaveBeenCalledWith({ furiganaUnknownOnly: true })
  })

  it('выключает фуригану только над неизученными кандзи', () => {
    store.data = makeData({
      settings: makeSettings({ furiganaUnknownOnly: true }),
    })
    renderSettings()
    fireEvent.click(screen.getByRole('tab', { name: 'settings.tabLearning' }))
    const checkbox = screen.getByRole('checkbox', {
      name: 'settings.furiganaUnknownOnly',
    }) as HTMLInputElement

    expect(checkbox.checked).toBe(true)
    fireEvent.click(checkbox)
    expect(store.setSettings).toHaveBeenCalledWith({ furiganaUnknownOnly: false })
  })
})
