import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const SHOW_DELAY = 220
const GAP = 8
const MARGIN = 8
const TOOLTIP_ID = 'app-tooltip'

interface TooltipState {
  text: string
  anchor: Element
}

interface ActiveTarget {
  el: Element
  title: string
  describedBy: string | null
}

/**
 * Единый слой подсказок вместо системного title:
 * перехватывает наведение и фокус, временно убирает title
 * и показывает подсказку в стиле приложения.
 */
export function TooltipLayer() {
  const [tip, setTip] = useState<TooltipState | null>(null)
  const tipRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = tipRef.current
    if (!tip || !el) return
    const rect = tip.anchor.getBoundingClientRect()
    const tipRect = el.getBoundingClientRect()
    let placement: 'top' | 'bottom' = 'top'
    let top = rect.top - tipRect.height - GAP
    if (top < MARGIN) {
      placement = 'bottom'
      top = rect.bottom + GAP
    }
    if (top + tipRect.height > window.innerHeight - MARGIN) {
      top = Math.max(MARGIN, window.innerHeight - tipRect.height - MARGIN)
    }
    let left = rect.left + rect.width / 2 - tipRect.width / 2
    left = Math.min(
      Math.max(left, MARGIN),
      Math.max(MARGIN, window.innerWidth - tipRect.width - MARGIN),
    )
    el.dataset.placement = placement
    el.style.left = `${Math.round(left)}px`
    el.style.top = `${Math.round(top)}px`
    el.style.visibility = 'visible'
  }, [tip])

  useEffect(() => {
    let active: ActiveTarget | null = null
    let timer: number | null = null
    let pointerActive = false

    const clearTimer = () => {
      if (timer !== null) {
        window.clearTimeout(timer)
        timer = null
      }
    }

    const restore = () => {
      if (!active) return
      const { el, title, describedBy } = active
      if (!el.hasAttribute('title')) el.setAttribute('title', title)
      if (describedBy === null) el.removeAttribute('aria-describedby')
      else el.setAttribute('aria-describedby', describedBy)
      active = null
    }

    const hide = () => {
      clearTimer()
      restore()
      setTip((current) => (current ? null : current))
    }

    const show = (el: Element, delay: number) => {
      if (!el.isConnected || active?.el === el) return
      hide()
      const title = el.getAttribute('title')
      if (!title || !title.trim()) return
      const describedBy = el.getAttribute('aria-describedby')
      el.removeAttribute('title')
      el.setAttribute(
        'aria-describedby',
        describedBy ? `${describedBy} ${TOOLTIP_ID}` : TOOLTIP_ID,
      )
      active = { el, title, describedBy }
      const text = title.trim()
      if (delay <= 0) {
        setTip({ text, anchor: el })
        return
      }
      timer = window.setTimeout(() => {
        timer = null
        if (active?.el === el && el.isConnected) setTip({ text, anchor: el })
      }, delay)
    }

    const closestTitle = (target: EventTarget | null): Element | null => {
      if (!(target instanceof Element)) return null
      return target.closest('[title]')
    }

    const onMouseOver = (event: MouseEvent) => {
      const el = closestTitle(event.target)
      if (!el || active?.el === el) return
      show(el, SHOW_DELAY)
    }

    const onMouseOut = (event: MouseEvent) => {
      if (!active) return
      const related = event.relatedTarget
      if (related instanceof Node && active.el.contains(related)) return
      hide()
    }

    const onFocusIn = (event: FocusEvent) => {
      if (pointerActive) return
      const el = closestTitle(event.target)
      if (!el || active?.el === el) return
      show(el, 0)
    }

    const onFocusOut = (event: FocusEvent) => {
      if (!active) return
      const related = event.relatedTarget
      if (related instanceof Node && active.el.contains(related)) return
      hide()
    }

    const onPointerDown = () => {
      pointerActive = true
      hide()
    }
    const onPointerUp = () => {
      pointerActive = false
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide()
    }
    const onScrollOrResize = () => hide()

    document.addEventListener('mouseover', onMouseOver)
    document.addEventListener('mouseout', onMouseOut)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('pointerup', onPointerUp)
    document.addEventListener('pointercancel', onPointerUp)
    document.addEventListener('scroll', onScrollOrResize, true)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onScrollOrResize)

    return () => {
      clearTimer()
      restore()
      document.removeEventListener('mouseover', onMouseOver)
      document.removeEventListener('mouseout', onMouseOut)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('pointerup', onPointerUp)
      document.removeEventListener('pointercancel', onPointerUp)
      document.removeEventListener('scroll', onScrollOrResize, true)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onScrollOrResize)
    }
  }, [])

  if (!tip) return null
  return (
    <div
      ref={tipRef}
      id={TOOLTIP_ID}
      role="tooltip"
      className="app-tooltip"
      style={{ visibility: 'hidden' }}
    >
      {tip.text}
    </div>
  )
}
