import { useEffect, useRef, useState } from 'react'
import type { Route } from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { streak } from '../lib/stats'
import { Icon, type IconName } from './Icon'

interface SidebarProps {
  route: Route
  onNavigate: (route: Route) => void
  searchQuery: string
  onSearch: (query: string) => void
  /** Метка фокуса поиска: меняется при Ctrl+K. */
  searchFocus?: number
  /** Тур временно разворачивает меню, не меняя выбор пользователя. */
  forceExpanded?: boolean
}

const NAV: {
  id: 'home' | 'decks' | 'cards' | 'texts' | 'problems' | 'kanamap' | 'stats' | 'data'
  labelKey: string
  icon: IconName
}[] = [
  { id: 'home', labelKey: 'nav.study', icon: 'sprout' },
  { id: 'decks', labelKey: 'nav.decks', icon: 'layers' },
  { id: 'cards', labelKey: 'nav.cards', icon: 'text' },
  { id: 'texts', labelKey: 'nav.texts', icon: 'book' },
  { id: 'problems', labelKey: 'nav.problems', icon: 'query' },
  { id: 'kanamap', labelKey: 'nav.kanamap', icon: 'grid' },
  { id: 'stats', labelKey: 'nav.stats', icon: 'chart' },
  { id: 'data', labelKey: 'nav.data', icon: 'database' },
]

const SIDEBAR_STORAGE_KEY = 'kotoba.sidebarCollapsed'

export function Sidebar({
  route,
  onNavigate,
  searchQuery,
  onSearch,
  searchFocus,
  forceExpanded,
}: SidebarProps) {
  const { data } = useStore()
  const { t } = useI18n()
  const days = streak(data.history, Date.now(), data.settings.dayStartHour)
  const searchRef = useRef<HTMLInputElement>(null)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0')
    } catch {
      /* настройка не критична */
    }
  }, [collapsed])

  useEffect(() => {
    if (!searchFocus) return
    setCollapsed(false)
    const input = searchRef.current
    if (!input) return
    input.focus()
    input.select()
  }, [searchFocus])

  const isCollapsed = collapsed && !forceExpanded

  const isActive = (id: string) => {
    if (id === 'decks') {
      return (
        route.name === 'decks' ||
        route.name === 'deck' ||
        route.name === 'unknownKanji'
      )
    }
    return route.name === id
  }

  return (
    <aside className={`sidebar${isCollapsed ? ' is-collapsed' : ''}`}>
      <div className="sidebar-top">
        <div className="sidebar-head">
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={isCollapsed ? t('sidebar.expand') : t('sidebar.collapse')}
            aria-expanded={!isCollapsed}
            aria-controls="sidebar-nav"
            data-label={isCollapsed ? t('sidebar.expand') : t('sidebar.collapse')}
            title={isCollapsed ? t('sidebar.expand') : t('sidebar.collapse')}
          >
            <Icon name={isCollapsed ? 'chevron-right' : 'chevron-left'} size={19} />
          </button>
        </div>

        <label
          className="sidebar-search"
          title={t('search.fieldHint')}
        >
          <Icon name="search" size={17} />
          <input
            ref={searchRef}
            type="search"
            value={searchQuery}
            onChange={(event) => onSearch(event.target.value)}
            onFocus={() => {
              if (collapsed) setCollapsed(false)
            }}
            placeholder={t('nav.search')}
            aria-label={t('search.fieldAria')}
          />
          <kbd className="nav-kbd">Ctrl K</kbd>
        </label>

        <nav className="nav" id="sidebar-nav">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item${isActive(item.id) ? ' active' : ''}`}
              onClick={() => onNavigate({ name: item.id } as Route)}
              aria-current={isActive(item.id) ? 'page' : undefined}
              data-label={t(item.labelKey)}
              data-tour={`nav-${item.id}`}
            >
              <Icon name={item.icon} size={19} />
              <span className="nav-label">{t(item.labelKey)}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <button
          type="button"
          className="nav-item"
          onClick={() => onNavigate({ name: 'stats' })}
          data-label={days > 0 ? t('count.days', { n: days }) : t('sidebar.streak')}
        >
          <Icon
            name="flame"
            size={19}
            className={days > 0 ? 'streak-flame-lit' : undefined}
          />
          <span className="nav-label">
            {days > 0 ? t('count.days', { n: days }) : t('sidebar.streak')}
          </span>
        </button>

        <button
          type="button"
          className={`nav-item nav-settings${route.name === 'settings' ? ' active' : ''}`}
          onClick={() => onNavigate({ name: 'settings' })}
          aria-current={route.name === 'settings' ? 'page' : undefined}
          data-label={t('nav.settings')}
          data-tour="nav-settings"
        >
          <Icon name="sliders" size={19} />
          <span className="nav-label">{t('nav.settings')}</span>
        </button>

        <button
          type="button"
          className={`nav-item nav-help${
            route.name === 'help' ||
            route.name === 'helpGuide' ||
            route.name === 'ttsHelp'
              ? ' active'
              : ''
          }`}
          onClick={() => onNavigate({ name: 'help' })}
          aria-current={
            route.name === 'help' ||
            route.name === 'helpGuide' ||
            route.name === 'ttsHelp'
              ? 'page'
              : undefined
          }
          data-label={t('nav.help')}
          data-tour="nav-help"
        >
          <Icon name="help" size={19} />
          <span className="nav-label">{t('nav.help')}</span>
        </button>

        <p className="sidebar-note">
          <Icon name="lock" size={12} /> {t('sidebar.privacy')}
        </p>
      </div>
    </aside>
  )
}
