// @vitest-environment jsdom
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { SrsSettings } from './SrsSettings'
import { STANDARD_SRS_SETTINGS } from '../lib/srs'

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

function Demo() {
  const [value, setValue] = useState({ ...STANDARD_SRS_SETTINGS })
  return <SrsSettings value={value} onChange={setValue} />
}

afterEach(cleanup)

describe('SrsSettings', () => {
  it('по умолчанию показывает стандартный пресет', () => {
    render(<Demo />)

    expect(screen.getByRole('group', { name: 'settings.srsPresetAria' })).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'settings.srsPresetStandard' }).className,
    ).toContain('active')
  })

  it('применяет пресет ко всем значениям', () => {
    render(<Demo />)

    fireEvent.click(screen.getByRole('button', { name: 'settings.srsPresetSoft' }))

    expect(
      screen.getByRole('button', { name: 'settings.srsPresetSoft' }).className,
    ).toContain('active')
    expect((screen.getByLabelText('settings.srsAgain') as HTMLInputElement).value).toBe(
      '20',
    )
    expect((screen.getByLabelText('settings.srsEasy') as HTMLInputElement).value).toBe(
      '5',
    )
  })

  it('показывает все значения интенсивного пресета', () => {
    render(<Demo />)

    fireEvent.click(screen.getByRole('button', { name: 'settings.srsPresetIntensive' }))

    expect(
      document.querySelector('#srs-hard-growth .select-value')?.textContent,
    ).toBe('settings.srsHardLow')
    expect(document.querySelector('#srs-easy-bonus .select-value')?.textContent).toBe(
      'settings.srsEasyLow',
    )
    expect(document.querySelector('#srs-growth .select-value')?.textContent).toBe(
      'settings.srsGrowthSlow',
    )
  })

  it('переключает на свои значения после правки', () => {
    render(<Demo />)

    fireEvent.change(screen.getByLabelText('settings.srsAgain'), {
      target: { value: '7' },
    })

    expect(
      screen.getByRole('button', { name: 'settings.srsPresetCustom' }).className,
    ).toContain('active')
    expect((screen.getByLabelText('settings.srsAgain') as HTMLInputElement).value).toBe(
      '7',
    )
  })
})
