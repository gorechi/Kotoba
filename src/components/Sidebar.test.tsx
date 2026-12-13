// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Sidebar } from './Sidebar'
import type { Route } from '../types'

vi.mock('../state/store', () => ({
  useStore: () => ({
    data: { history: {}, settings: { dayStartHour: 0 }, decks: [] },
  }),
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

const STORAGE_KEY = 'kotoba.sidebarCollapsed'
const noop = () => {}

function renderSidebar(route: Route = { name: 'home' }) {
  return render(
    <Sidebar
      route={route}
      onNavigate={noop}
      searchQuery=""
      onSearch={noop}
    />,
  )
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(cleanup)

describe('Sidebar', () => {
  it('разворачивается и сворачивается кнопкой', () => {
    const { container } = renderSidebar()
    const toggle = screen.getByRole('button', { name: 'sidebar.collapse' })

    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(toggle.getAttribute('aria-controls')).toBe('sidebar-nav')

    fireEvent.click(toggle)

    expect(container.querySelector('.sidebar')?.className).toContain('is-collapsed')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(toggle.getAttribute('aria-label')).toBe('sidebar.expand')
  })

  it('не убирает подписи из разметки при сворачивании', () => {
    const { container } = renderSidebar()
    fireEvent.click(screen.getByRole('button', { name: 'sidebar.collapse' }))

    const label = screen.getByText('nav.study')
    expect(label.className).toBe('nav-label')
    expect(container.querySelectorAll('.nav-label').length).toBe(11)
  })

  it('помечает активный пункт', () => {
    renderSidebar({ name: 'home' })
    expect(screen.getByText('nav.study').closest('button')?.getAttribute('aria-current')).toBe(
      'page',
    )
  })

  it('ищет по вводу в поле', () => {
    const onSearch = vi.fn()
    render(
      <Sidebar
        route={{ name: 'home' }}
        onNavigate={noop}
        searchQuery=""
        onSearch={onSearch}
      />,
    )

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'ねこ' },
    })
    expect(onSearch).toHaveBeenCalledWith('ねこ')
  })

  it('разворачивает меню и фокусирует поиск по Ctrl+K', () => {
    const { container, rerender } = render(
      <Sidebar
        route={{ name: 'home' }}
        onNavigate={noop}
        searchQuery=""
        onSearch={noop}
        searchFocus={0}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'sidebar.collapse' }))
    expect(container.querySelector('.sidebar')?.className).toContain('is-collapsed')

    rerender(
      <Sidebar
        route={{ name: 'home' }}
        onNavigate={noop}
        searchQuery=""
        onSearch={noop}
        searchFocus={1}
      />,
    )

    expect(screen.getByRole('searchbox')).toBe(document.activeElement)
    expect(container.querySelector('.sidebar')?.className).not.toContain(
      'is-collapsed',
    )
  })

  it('подсвечивает «Колоды» на странице отдельной колоды', () => {
    renderSidebar({ name: 'deck', deckId: 'deck-1' })
    expect(
      screen.getByText('nav.decks').closest('button')?.getAttribute('aria-current'),
    ).toBe('page')
  })

  it('запоминает состояние между монтированиями', () => {
    const { unmount } = renderSidebar()
    fireEvent.click(screen.getByRole('button', { name: 'sidebar.collapse' }))
    expect(localStorage.getItem(STORAGE_KEY)).toBe('1')
    unmount()

    renderSidebar()
    expect(screen.getByRole('button', { name: 'sidebar.expand' })).toBeTruthy()
  })
})
