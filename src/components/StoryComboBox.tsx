import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { createPortal } from 'react-dom'
import type { TextStory } from '../types'
import { useI18n } from '../lib/i18n-react'
import { Icon } from './Icon'

interface StoryComboBoxProps {
  id: string
  stories: TextStory[]
  value: string
  onChange: (value: string) => void
  placeholder: string
}

interface MenuPosition {
  left: number
  width: number
  top?: number
  bottom?: number
  maxHeight: number
}

/** Поле истории: можно выбрать существующую или ввести новую. */
export function StoryComboBox({
  id,
  stories,
  value,
  onChange,
  placeholder,
}: StoryComboBoxProps) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [position, setPosition] = useState<MenuPosition | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLUListElement>(null)
  const menuId = useId()

  const filtered = useMemo(() => {
    const query = value.trim().toLocaleLowerCase()
    if (!query) return stories
    return stories.filter((story) =>
      story.title.toLocaleLowerCase().includes(query),
    )
  }, [stories, value])

  const optionId = (index: number) => `${menuId}-option-${index}`

  const updatePosition = () => {
    const input = inputRef.current
    if (!input) return
    const rect = input.getBoundingClientRect()
    const gap = 4
    const spaceBelow = window.innerHeight - rect.bottom - gap - 8
    const spaceAbove = rect.top - gap - 8
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow
    setPosition({
      left: rect.left,
      width: rect.width,
      maxHeight: Math.max(120, Math.min(260, openUp ? spaceAbove : spaceBelow)),
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + gap }
        : { top: rect.bottom + gap }),
    })
  }

  const openMenu = () => {
    if (stories.length === 0) return
    updatePosition()
    const selected = filtered.findIndex((story) => story.title === value)
    setActiveIndex(selected >= 0 ? selected : 0)
    setOpen(true)
  }

  const closeMenu = (focus = false) => {
    setOpen(false)
    if (focus) inputRef.current?.focus()
  }

  const choose = (index: number) => {
    const story = filtered[index]
    if (!story) return
    onChange(story.title)
    closeMenu(true)
  }

  const moveActive = (delta: 1 | -1) => {
    if (filtered.length === 0) return
    setActiveIndex(
      (activeIndex + delta + filtered.length) % filtered.length,
    )
  }

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (inputRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return
      }
      setOpen(false)
    }
    const onScroll = () => setOpen(false)
    const onResize = () => updatePosition()
    document.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    setActiveIndex(filtered.length > 0 ? 0 : -1)
  }, [filtered, open])

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openMenu()
        return
      }
      if (filtered.length > 0) {
        moveActive(event.key === 'ArrowDown' ? 1 : -1)
      }
      return
    }
    if (event.key === 'Escape') {
      if (open) {
        event.preventDefault()
        closeMenu()
      }
      return
    }
    if (event.key === 'Enter' && open) {
      if (filtered.length > 0 && activeIndex >= 0) {
        event.preventDefault()
        choose(activeIndex)
      } else {
        closeMenu()
      }
      return
    }
    if (event.key === 'Tab') {
      closeMenu()
    }
  }

  const menuStyle = position
    ? {
        position: 'fixed' as const,
        left: position.left,
        width: position.width,
        top: position.top,
        bottom: position.bottom,
        maxHeight: position.maxHeight,
      }
    : undefined

  return (
    <>
      <span className="story-combo">
        <input
          ref={inputRef}
          id={id}
          value={value}
          onChange={(event) => {
            onChange(event.target.value)
            if (stories.length > 0) {
              updatePosition()
              setOpen(true)
            }
          }}
          onClick={openMenu}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          maxLength={120}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-activedescendant={
            open && activeIndex >= 0 ? optionId(activeIndex) : undefined
          }
          aria-label={t('texts.storyLabel')}
        />
        <Icon name="chevron-down" size={16} className="select-chevron" />
      </span>

      {open &&
        position &&
        createPortal(
          <ul
            ref={menuRef}
            id={menuId}
            role="listbox"
            className="select-menu"
            style={menuStyle}
            aria-label={t('texts.storyLabel')}
          >
            {filtered.length === 0 ? (
              <li className="story-combo-empty">
                {t('texts.storyCreateHint')}
              </li>
            ) : (
              filtered.map((story, index) => (
                <li
                  key={story.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={story.title === value}
                  className={`select-option${
                    index === activeIndex ? ' is-active' : ''
                  }`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(index)}
                >
                  {story.title}
                </li>
              ))
            )}
          </ul>,
          document.body,
        )}
    </>
  )
}
