// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TooltipLayer } from './TooltipLayer'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('TooltipLayer', () => {
  it('заменяет системный title своим тултипом при наведении', () => {
    render(
      <>
        <button title="Учить чтение">book</button>
        <TooltipLayer />
      </>,
    )
    const button = screen.getByRole('button', { name: 'book' })

    fireEvent.mouseOver(button)
    expect(button.hasAttribute('title')).toBe(false)
    expect(screen.queryByRole('tooltip')).toBeNull()

    act(() => {
      vi.advanceTimersByTime(300)
    })
    const tip = screen.getByRole('tooltip')
    expect(tip.textContent).toBe('Учить чтение')
    expect(button.getAttribute('aria-describedby')).toBe('app-tooltip')

    fireEvent.mouseOut(button, { relatedTarget: document.body })
    expect(button.getAttribute('title')).toBe('Учить чтение')
    expect(button.hasAttribute('aria-describedby')).toBe(false)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('показывает подсказку при фокусе с клавиатуры и скрывает по Escape', () => {
    render(
      <>
        <button title="Учить письмо">pen</button>
        <TooltipLayer />
      </>,
    )
    const button = screen.getByRole('button', { name: 'pen' })

    fireEvent.focusIn(button)
    expect(screen.getByRole('tooltip').textContent).toBe('Учить письмо')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(button.getAttribute('title')).toBe('Учить письмо')
  })

  it('не реагирует на фокус после клика мышью и восстанавливает title при размонтировании', () => {
    const view = render(
      <>
        <button title="Просмотр">eye</button>
        <TooltipLayer />
      </>,
    )
    const button = screen.getByRole('button', { name: 'eye' })

    fireEvent.pointerDown(button)
    fireEvent.focusIn(button)
    fireEvent.pointerUp(button)
    expect(screen.queryByRole('tooltip')).toBeNull()

    fireEvent.mouseOver(button)
    expect(button.hasAttribute('title')).toBe(false)
    view.unmount()
    expect(button.getAttribute('title')).toBe('Просмотр')
  })
})
