(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Scroll progress and sticky header state.
  const progressBar = document.querySelector('.scroll-progress span')
  const header = document.querySelector('.site-header')
  const navLinks = [...document.querySelectorAll('.site-nav a[href^="#"]')].filter(
    (link) => link.getAttribute('href') !== '#download',
  )
  const navSections = navLinks
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean)

  let frame = 0
  const onScroll = () => {
    if (frame) return
    frame = window.requestAnimationFrame(() => {
      frame = 0
      const scrollY = window.scrollY
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (progressBar) {
        progressBar.style.width = `${max > 0 ? Math.min(100, (scrollY / max) * 100) : 0}%`
      }
      header?.classList.toggle('is-scrolled', scrollY > 12)

      let active = null
      for (const section of navSections) {
        if (section.offsetTop <= scrollY + 150) active = section
      }
      for (const link of navLinks) {
        link.classList.toggle(
          'is-active',
          Boolean(active) && link.getAttribute('href') === `#${active.id}`,
        )
      }
    })
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()

  // Gentle reveal on scroll.
  const revealItems = [...document.querySelectorAll('.reveal')]
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealItems.forEach((item) => item.classList.add('is-visible'))
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    )
    revealItems.forEach((item) => observer.observe(item))
  }

  // Subtle depth: decorative layers drift with the scroll, the hero reacts to the pointer.
  const parallaxLayers = [...document.querySelectorAll('[data-parallax]')]
  if (!reduceMotion && parallaxLayers.length) {
    let parallaxFrame = 0
    const updateParallax = () => {
      parallaxFrame = 0
      const viewport = window.innerHeight
      for (const layer of parallaxLayers) {
        const rect = layer.getBoundingClientRect()
        if (rect.bottom < -viewport * 0.25 || rect.top > viewport * 1.25) continue
        const center = rect.top + rect.height / 2
        const offset = (center - viewport / 2) / viewport
        const speed = Number(layer.dataset.parallax) || 0
        layer.style.setProperty('--shift', `${(-offset * speed * 58).toFixed(2)}px`)
      }
    }
    const requestParallax = () => {
      if (parallaxFrame) return
      parallaxFrame = window.requestAnimationFrame(updateParallax)
    }
    window.addEventListener('scroll', requestParallax, { passive: true })
    window.addEventListener('resize', requestParallax)
    updateParallax()
  }

  const bindPointerParallax = (scene) => {
    let targetX = 0
    let targetY = 0
    let currentX = 0
    let currentY = 0
    let pointerFrame = 0
    const animatePointer = () => {
      currentX += (targetX - currentX) * 0.09
      currentY += (targetY - currentY) * 0.09
      scene.style.setProperty('--mx', currentX.toFixed(4))
      scene.style.setProperty('--my', currentY.toFixed(4))
      if (Math.abs(targetX - currentX) > 0.0015 || Math.abs(targetY - currentY) > 0.0015) {
        pointerFrame = window.requestAnimationFrame(animatePointer)
      } else {
        pointerFrame = 0
      }
    }
    const startPointer = () => {
      if (pointerFrame) return
      pointerFrame = window.requestAnimationFrame(animatePointer)
    }
    scene.addEventListener('pointermove', (event) => {
      const rect = scene.getBoundingClientRect()
      targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2
      startPointer()
    })
    scene.addEventListener('pointerleave', () => {
      targetX = 0
      targetY = 0
      startPointer()
    })
  }

  if (
    !reduceMotion &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  ) {
    for (const scene of document.querySelectorAll('[data-pointer-parallax]')) {
      bindPointerParallax(scene)
    }
  }

  // The hero card flips on click, Enter or Space.
  document.querySelectorAll('[data-flip]').forEach((card) => {
    card.addEventListener('click', () => {
      const flipped = card.classList.toggle('is-flipped')
      const label = flipped ? card.dataset.flipBack : card.dataset.flipFront
      if (label) card.setAttribute('aria-label', label)
    })
  })

  // Reading / writing demo: switching modes flips the card.
  const modeTabs = [...document.querySelectorAll('.mode-tab')]
  const modeCard = document.querySelector('[data-mode-card]')
  const modeFaces = {
    reading: document.getElementById('mode-reading'),
    writing: document.getElementById('mode-writing'),
  }
  const revealButton = document.querySelector('.demo-reveal')
  let activeMode = 'reading'

  const syncReveal = () => {
    const face = modeFaces[activeMode]
    if (!revealButton || !face) return
    const revealed = face.classList.contains('is-revealed')
    const showLabel = revealButton.dataset.showLabel || 'Показать ответ'
    const hideLabel = revealButton.dataset.hideLabel || 'Скрыть ответ'
    revealButton.textContent = revealed ? hideLabel : showLabel
    revealButton.setAttribute('aria-expanded', String(revealed))
    revealButton.setAttribute('aria-controls', face.id)
  }

  const activateMode = (mode) => {
    if (!modeFaces[mode]) return
    activeMode = mode
    modeCard?.classList.toggle('is-flipped', mode === 'writing')
    for (const tab of modeTabs) {
      const active = tab.dataset.mode === mode
      tab.classList.toggle('is-active', active)
      tab.setAttribute('aria-selected', String(active))
      tab.tabIndex = active ? 0 : -1
    }
    for (const [name, face] of Object.entries(modeFaces)) {
      if (!face) continue
      const active = name === mode
      face.setAttribute('aria-hidden', String(!active))
      face.toggleAttribute('inert', !active)
    }
    syncReveal()
  }

  for (const tab of modeTabs) {
    tab.addEventListener('click', () => activateMode(tab.dataset.mode))
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const index = modeTabs.indexOf(tab)
      const next =
        event.key === 'ArrowRight'
          ? modeTabs[(index + 1) % modeTabs.length]
          : modeTabs[(index - 1 + modeTabs.length) % modeTabs.length]
      next.focus()
      activateMode(next.dataset.mode)
    })
  }

  if (modeTabs.length) {
    activateMode(
      modeTabs.find((tab) => tab.classList.contains('is-active'))?.dataset.mode ?? 'reading',
    )
  }

  if (revealButton) {
    revealButton.setAttribute('aria-expanded', 'false')
    revealButton.addEventListener('click', () => {
      const face = modeFaces[activeMode]
      if (!face) return
      face.classList.toggle('is-revealed')
      syncReveal()
    })
  }

  // Subtle tilt on screenshot and card frames.
  if (
    !reduceMotion &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  ) {
    for (const frame of document.querySelectorAll('[data-tilt]')) {
      let targetX = 0
      let targetY = 0
      let currentX = 0
      let currentY = 0
      let tiltFrame = 0
      const animateTilt = () => {
        currentX += (targetX - currentX) * 0.12
        currentY += (targetY - currentY) * 0.12
        frame.style.setProperty('--tilt-x', (currentX * 4).toFixed(2))
        frame.style.setProperty('--tilt-y', (-currentY * 3).toFixed(2))
        if (
          Math.abs(targetX - currentX) > 0.001 ||
          Math.abs(targetY - currentY) > 0.001
        ) {
          tiltFrame = window.requestAnimationFrame(animateTilt)
        } else {
          tiltFrame = 0
        }
      }
      const startTilt = () => {
        if (!tiltFrame) tiltFrame = window.requestAnimationFrame(animateTilt)
      }
      frame.addEventListener('pointermove', (event) => {
        const rect = frame.getBoundingClientRect()
        targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2
        targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2
        startTilt()
      })
      frame.addEventListener('pointerleave', () => {
        targetX = 0
        targetY = 0
        startTilt()
      })
    }
  }

  // Example rating chips in the study section.
  for (const demo of document.querySelectorAll('[data-rating-demo]')) {
    const result = demo.querySelector('[data-rating-result]')
    const buttons = [...demo.querySelectorAll('.rating-option')]
    if (!result || !buttons.length) continue
    const initial = result.textContent
    for (const button of buttons) {
      button.setAttribute('aria-pressed', 'false')
      button.addEventListener('click', () => {
        for (const item of buttons) {
          const active = item === button
          item.classList.toggle('is-active', active)
          item.setAttribute('aria-pressed', String(active))
        }
        result.textContent = button.dataset.result || initial
      })
    }
  }

  // Typed answer checking demo.
  for (const form of document.querySelectorAll('[data-typing-demo]')) {
    if (!(form instanceof HTMLFormElement)) continue
    const input = form.querySelector('input')
    const result = form.querySelector('[data-typing-result]')
    if (!input || !result) continue
    const accepted = (form.dataset.accepted || '')
      .split('|')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean)
    const initial = result.textContent
    const setState = (text, state) => {
      result.textContent = text
      result.classList.toggle('is-correct', state === 'correct')
      result.classList.toggle('is-wrong', state === 'wrong')
      if (state === 'wrong') input.setAttribute('aria-invalid', 'true')
      else input.removeAttribute('aria-invalid')
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const value = input.value.trim().toLowerCase()
      if (!value) {
        setState(form.dataset.empty || initial, '')
        input.focus()
        return
      }
      const correct = accepted.includes(value)
      setState(
        correct
          ? form.dataset.correct || 'Correct'
          : form.dataset.wrong || 'Try again',
        correct ? 'correct' : 'wrong',
      )
    })
    input.addEventListener('input', () => setState(initial, ''))
  }

  // Kanji explorer tabs.
  for (const explorer of document.querySelectorAll('[data-kanji-explorer]')) {
    const tabs = [...explorer.querySelectorAll('[data-kanji-tab]')]
    const panels = [...explorer.querySelectorAll('[data-kanji-panel]')]
    const activateKanji = (key) => {
      for (const tab of tabs) {
        const active = tab.dataset.kanjiTab === key
        tab.classList.toggle('is-active', active)
        tab.setAttribute('aria-selected', String(active))
        tab.tabIndex = active ? 0 : -1
      }
      for (const panel of panels) {
        const active = panel.dataset.kanjiPanel === key
        panel.classList.toggle('is-active', active)
        panel.hidden = !active
      }
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activateKanji(tab.dataset.kanjiTab))
      tab.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        const next =
          event.key === 'ArrowRight'
            ? tabs[(index + 1) % tabs.length]
            : tabs[(index - 1 + tabs.length) % tabs.length]
        next.focus()
        activateKanji(next.dataset.kanjiTab)
      })
    })
    const activeTab = tabs.find((tab) => tab.classList.contains('is-active')) ?? tabs[0]
    if (activeTab) activateKanji(activeTab.dataset.kanjiTab)
  }

  // Reader demo: click a word and see its reading, meaning and a card preview.
  for (const demo of document.querySelectorAll('[data-reader-demo]')) {
    const words = [...demo.querySelectorAll('[data-reader-word]')]
    const surface = demo.querySelector('[data-reader-surface]')
    const reading = demo.querySelector('[data-reader-reading]')
    const meaning = demo.querySelector('[data-reader-meaning]')
    const pos = demo.querySelector('[data-reader-pos]')
    const created = demo.querySelector('[data-reader-created]')
    const cardButton = demo.querySelector('[data-reader-card]')
    if (!words.length) continue

    const selectWord = (word) => {
      for (const item of words) item.classList.toggle('is-active', item === word)
      if (surface) surface.textContent = word.dataset.surface || ''
      if (reading) reading.textContent = word.dataset.reading || ''
      if (meaning) meaning.textContent = word.dataset.meaning || ''
      if (pos) pos.textContent = word.dataset.pos || ''
      if (created) {
        created.hidden = true
        created.textContent = ''
      }
    }

    for (const word of words) {
      word.addEventListener('click', () => selectWord(word))
    }
    cardButton?.addEventListener('click', () => {
      const active = words.find((word) => word.classList.contains('is-active')) ?? words[0]
      if (!active || !created) return
      created.hidden = false
      created.textContent = `${active.dataset.surface} — ${active.dataset.reading} — ${active.dataset.meaning}`
    })
    const initial = words.find((word) => word.classList.contains('is-active')) ?? words[0]
    if (initial) selectWord(initial)
  }
})()
