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

  // Compact kana conversion for the live card-field demo.
  const pairMap = (source) =>
    Object.fromEntries(
      source
        .trim()
        .split(/\s+/)
        .map((pair) => {
          const index = pair.indexOf(':')
          return [pair.slice(0, index), pair.slice(index + 1)]
        }),
    )

  const ROMAJI_KANA = pairMap(`
    a:あ i:い u:う e:え o:お
    ka:か ki:き ku:く ke:け ko:こ
    kya:きゃ kyu:きゅ kyo:きょ
    sa:さ si:し shi:し su:す se:せ so:そ
    sha:しゃ shu:しゅ sho:しょ sya:しゃ syu:しゅ syo:しょ
    ta:た ti:ち chi:ち tu:つ tsu:つ te:て to:と
    cha:ちゃ chu:ちゅ cho:ちょ tya:ちゃ tyu:ちゅ tyo:ちょ
    na:な ni:に nu:ぬ ne:ね no:の
    nya:にゃ nyu:にゅ nyo:にょ
    ha:は hi:ひ fu:ふ hu:ふ he:へ ho:ほ
    hya:ひゃ hyu:ひゅ hyo:ひょ
    ma:ま mi:み mu:む me:め mo:も
    mya:みゃ myu:みゅ myo:みょ
    ya:や yu:ゆ yo:よ
    ra:ら ri:り ru:る re:れ ro:ろ
    rya:りゃ ryu:りゅ ryo:りょ
    wa:わ wo:を
    ga:が gi:ぎ gu:ぐ ge:げ go:ご
    gya:ぎゃ gyu:ぎゅ gyo:ぎょ
    za:ざ ji:じ zi:じ zu:ず ze:ぜ zo:ぞ
    ja:じゃ ju:じゅ jo:じょ zya:じゃ zyu:じゅ zyo:じょ
    da:だ di:ぢ du:づ de:で do:ど
    ba:ば bi:び bu:ぶ be:べ bo:ぼ
    bya:びゃ byu:びゅ byo:びょ
    pa:ぱ pi:ぴ pu:ぷ pe:ぺ po:ぽ
    pya:ぴゃ pyu:ぴゅ pyo:ぴょ
    fa:ふぁ fi:ふぃ fe:ふぇ fo:ふぉ
    vu:ゔ
  `)

  const CYRILLIC_KANA = pairMap(`
    а:あ и:い у:う э:え е:え о:お я:や ю:ゆ ё:よ й:い
    ка:か ки:き ку:く кэ:け ке:け ко:こ
    са:さ си:し ши:し су:す сэ:せ се:せ со:そ
    та:た ти:ち чи:ち цу:つ тэ:て те:て то:と
    на:な ни:に ну:ぬ нэ:ね не:ね но:の
    ха:は хи:ひ фу:ふ хэ:へ хе:へ хо:ほ
    ма:ま ми:み му:む мэ:ме ме:め мо:も
    ра:ら ри:り ру:る рэ:ре ре:ре ро:ро
    ва:わ во:を ву:ゔ
    га:が ги:ぎ гу:ぐ гэ:ге ге:ге го:ご
    дза:ざ дзи:じ дзу:ず дзэ:ぜ дзе:ぜ дзо:ぞ
    за:ざ зи:じ зу:ず зэ:ぜ зе:ぜ зо:ぞ
    да:だ дэ:で де:で до:ど
    ба:ば би:び бу:ぶ бэ:бе бе:бе бо:бо
    па:па пи:пи пу:пу пэ:пе пе:пе по:по
    кя:きゃ кю:きゅ кё:きょ
    ся:しゃ сю:しゅ сё:しょ
    тя:ちゃ тю:ちゅ тё:ちょ
    ня:にゃ ню:にゅ нё:にょ
    хя:ひゃ хю:ひゅ хё:ひょ
    мя:みゃ мю:みゅ мё:みょ
    ря:りゃ рю:りゅ рё:りょ
    гя:ぎゃ гю:ぎゅ гё:ぎょ
    дзя:じゃ дзю:じゅ дзё:じょ
    зя:じゃ зю:じゅ зё:じょ
    бя:びゃ бю:びゅ бё:びょ
    пя:ぴゃ пю:ぴゅ пё:ぴょ
    фа:ふぁ фи:ふぃ фэ:ふぇ фе:ふぇ фо:ふぉ
    ше:しぇ же:じぇ че:ちぇ
  `)

  const CYRILLIC_MODE_KANA = {
    ди: { hiragana: 'ぢ', katakana: 'でぃ' },
    ду: { hiragana: 'づ', katakana: 'どぅ' },
  }
  const CYRILLIC_VOWEL_SOUND = {
    а: 'a',
    и: 'i',
    у: 'u',
    э: 'e',
    е: 'e',
    о: 'o',
    я: 'a',
    ю: 'u',
    ё: 'o',
    й: 'i',
  }
  const CYRILLIC_VOWELS = new Set(Object.keys(CYRILLIC_VOWEL_SOUND))
  const CYRILLIC_PLAIN_VOWELS = new Set(['а', 'и', 'у', 'э', 'е', 'о'])
  const CYRILLIC_SEPARATORS = new Set(['ъ', 'ь', "'", '-'])
  const CYRILLIC_DOUBLED = new Set('бвгджзклмпрстфхцчшщ'.split(''))
  const HIRAGANA_LONG_VOWEL = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お' }
  const PUNCTUATION_KANA = {
    ',': '、',
    '.': '。',
    '?': '？',
    '!': '！',
    ':': '：',
    ';': '；',
    '(': '（',
    ')': '）',
    '[': '［',
    ']': '］',
    '{': '｛',
    '}': '｝',
    '~': '〜',
    '/': '・',
  }

  function hiraganaToKatakana(value) {
    return [...value]
      .map((char) => {
        const code = char.codePointAt(0)
        return code >= 0x3041 && code <= 0x3096
          ? String.fromCodePoint(code + 0x60)
          : char
      })
      .join('')
  }

  function katakanaToHiragana(value) {
    return [...value]
      .map((char) => {
        const code = char.codePointAt(0)
        return code >= 0x30a1 && code <= 0x30f6
          ? String.fromCodePoint(code - 0x60)
          : char
      })
      .join('')
  }

  function cyrillicKana(key, mode) {
    const special = CYRILLIC_MODE_KANA[key]
    if (special) return special[mode]
    return CYRILLIC_KANA[key]
  }

  function convertCyrillicRun(run, mode) {
    const text = run.toLowerCase()
    let out = ''
    let lastVowel = null
    let index = 0

    const push = (kana, key) => {
      out += kana
      lastVowel = key ? CYRILLIC_VOWEL_SOUND[key.slice(-1)] ?? null : null
    }

    while (index < text.length) {
      const char = text[index]

      if (CYRILLIC_SEPARATORS.has(char)) {
        index += 1
        continue
      }

      if (char === ':') {
        if (mode === 'katakana') out += 'ー'
        else if (lastVowel) out += HIRAGANA_LONG_VOWEL[lastVowel] ?? ''
        lastVowel = null
        index += 1
        continue
      }

      if (char === 'н') {
        const next = text[index + 1]
        if (next && CYRILLIC_SEPARATORS.has(next)) {
          out += 'ん'
          lastVowel = null
          index += 2
          continue
        }
        if (next && CYRILLIC_VOWELS.has(next)) {
          const kana = cyrillicKana(text.slice(index, index + 2), mode)
          if (kana) {
            push(kana, text.slice(index, index + 2))
            index += 2
            continue
          }
        }
        out += 'ん'
        lastVowel = null
        index += 1
        continue
      }

      if (CYRILLIC_VOWELS.has(char)) {
        const sound = CYRILLIC_VOWEL_SOUND[char]
        if (
          CYRILLIC_PLAIN_VOWELS.has(char) &&
          sound &&
          lastVowel === sound
        ) {
          out += mode === 'katakana' ? 'ー' : HIRAGANA_LONG_VOWEL[sound] ?? ''
          lastVowel = null
          index += 1
          continue
        }
        const kana = CYRILLIC_KANA[char]
        if (kana) {
          push(kana, char)
          index += 1
          continue
        }
      }

      if (
        CYRILLIC_DOUBLED.has(char) &&
        text[index + 1] === char &&
        CYRILLIC_VOWELS.has(text[index + 2] ?? '')
      ) {
        out += 'っ'
        lastVowel = null
        index += 1
        continue
      }

      const three = text.slice(index, index + 3)
      const kana3 = cyrillicKana(three, mode)
      if (kana3) {
        push(kana3, three)
        index += 3
        continue
      }

      const two = text.slice(index, index + 2)
      const kana2 = cyrillicKana(two, mode)
      if (kana2) {
        push(kana2, two)
        index += 2
        continue
      }

      out += char
      lastVowel = null
      index += 1
    }

    return out
  }

  function convertRomajiRun(run, mode) {
    const text = run.toLowerCase()
    const vowels = 'aeiou'
    let out = ''
    let index = 0

    while (index < text.length) {
      const char = text[index]

      if (char === "'") {
        index += 1
        continue
      }

      if (char === '-') {
        out += mode === 'katakana' ? 'ー' : '-'
        index += 1
        continue
      }

      if (char === 'n') {
        const next = text[index + 1]
        if (next === 'n') {
          out += 'ん'
          index += 1
          continue
        }
        if (next === "'") {
          out += 'ん'
          index += 2
          continue
        }
        const three = text.slice(index, index + 3)
        if (ROMAJI_KANA[three]) {
          out += ROMAJI_KANA[three]
          index += 3
          continue
        }
        const two = text.slice(index, index + 2)
        if (ROMAJI_KANA[two]) {
          out += ROMAJI_KANA[two]
          index += 2
          continue
        }
        if (!next || !/[a-z]/.test(next)) {
          out += 'ん'
          index += 1
          continue
        }
        out += 'ん'
        index += 1
        continue
      }

      const three = text.slice(index, index + 3)
      if (ROMAJI_KANA[three]) {
        out += ROMAJI_KANA[three]
        index += 3
        continue
      }

      const two = text.slice(index, index + 2)
      if (ROMAJI_KANA[two]) {
        out += ROMAJI_KANA[two]
        index += 2
        continue
      }

      if (
        /[a-z]/.test(char) &&
        text[index + 1] === char &&
        vowels.includes(text[index + 2] ?? '')
      ) {
        out += 'っ'
        index += 1
        continue
      }

      const single = ROMAJI_KANA[char]
      if (single) {
        out += single
        index += 1
        continue
      }

      out += text.slice(index)
      break
    }

    return out
  }

  function convertKanaDemo(value, mode) {
    if (!value) return value
    const prepared = value
      .replace(/[んン](?=(?:[aiueo]|y[auo]))/gi, 'n')
      .replace(/[んン](?=[а-яё])/gi, 'н')

    let result = prepared
      .replace(/[A-Za-z][A-Za-z'-]*/g, (run) => convertRomajiRun(run, mode))
      .replace(/[А-Яа-яЁё][А-Яа-яЁё'\-:]*/g, (run) =>
        convertCyrillicRun(run, mode),
      )

    result = result.replace(/[,\.\?!:;\(\)\[\]\{\}~\/]/g, (char) => {
      return PUNCTUATION_KANA[char] ?? char
    })

    return mode === 'katakana' ? hiraganaToKatakana(result) : result
  }

  const KANA_SIGNS = {
    hiragana: ['っ', 'ゃ', 'ゅ', 'ょ', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'ゔ'],
    katakana: ['ッ', 'ャ', 'ュ', 'ョ', 'ァ', 'ィ', 'ゥ', 'ェ', 'ォ', 'ヴ', 'ー'],
  }

  for (const demo of document.querySelectorAll('[data-kana-demo]')) {
    const input = demo.querySelector('[data-kana-input]')
    const modeButtons = [...demo.querySelectorAll('[data-kana-mode]')]
    const signsWrap = demo.querySelector('[data-kana-signs]')
    const examples = [...demo.querySelectorAll('[data-kana-example]')]
    if (!(input instanceof HTMLInputElement)) continue

    let mode = 'hiragana'

    const renderSigns = () => {
      if (!signsWrap) return
      signsWrap.replaceChildren()
      for (const sign of KANA_SIGNS[mode]) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'kana-demo-sign'
        button.dataset.kanaSign = sign
        button.textContent = sign
        const verb = document.documentElement.lang === 'ru' ? 'Вставить' : 'Insert'
        button.setAttribute('aria-label', `${verb} ${sign}`)
        button.addEventListener('click', () => {
          const start = input.selectionStart ?? input.value.length
          const end = input.selectionEnd ?? start
          const next = input.value.slice(0, start) + sign + input.value.slice(end)
          input.value = next
          input.focus()
          input.setSelectionRange(start + sign.length, start + sign.length)
        })
        signsWrap.append(button)
      }
    }

    const setMode = (next, convertExisting = true) => {
      if (next !== 'hiragana' && next !== 'katakana') return
      if (convertExisting && input.value) {
        const converted =
          next === 'katakana'
            ? hiraganaToKatakana(convertKanaDemo(input.value, next))
            : katakanaToHiragana(convertKanaDemo(input.value, next))
        input.value = converted
      }
      mode = next
      for (const button of modeButtons) {
        const active = button.dataset.kanaMode === mode
        button.classList.toggle('is-active', active)
        button.setAttribute('aria-pressed', String(active))
      }
      renderSigns()
    }

    for (const button of modeButtons) {
      button.addEventListener('click', () => {
        setMode(button.dataset.kanaMode)
        input.focus()
      })
    }

    input.addEventListener('input', () => {
      const raw = input.value
      const converted = convertKanaDemo(raw, mode)
      if (converted !== raw) {
        input.value = converted
        input.setSelectionRange(converted.length, converted.length)
      }
    })

    for (const chip of examples) {
      chip.addEventListener('click', () => {
        const targetMode = chip.dataset.kanaModeTarget
        if (targetMode) setMode(targetMode)
        const raw = chip.dataset.kanaExample || ''
        input.value = convertKanaDemo(raw, mode)
        input.focus()
        input.setSelectionRange(input.value.length, input.value.length)
      })
    }

    setMode('hiragana', false)
  }

  // Trash demo: restore or delete entries and watch the list update.
  for (const demo of document.querySelectorAll('[data-trash-demo]')) {
    const items = [...demo.querySelectorAll('[data-trash-item]')]
    const count = demo.querySelector('[data-trash-count]')
    const empty = demo.querySelector('[data-trash-empty]')
    const notice = demo.querySelector('[data-trash-notice]')
    const reset = demo.querySelector('[data-trash-reset]')
    if (!items.length) continue

    const isRu = document.documentElement.lang === 'ru'
    const countLabel = (value) => {
      if (!isRu) return `${value} ${value === 1 ? 'item' : 'items'}`
      const mod10 = value % 10
      const mod100 = value % 100
      const word =
        mod10 === 1 && mod100 !== 11
          ? 'запись'
          : mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)
            ? 'записи'
            : 'записей'
      return `${value} ${word}`
    }

    const syncTrash = () => {
      const visible = items.filter((item) => !item.hidden).length
      if (count) count.textContent = countLabel(visible)
      if (empty) empty.hidden = visible > 0
      if (reset) reset.hidden = visible === items.length
    }

    for (const item of items) {
      const restore = item.querySelector('[data-trash-restore]')
      const remove = item.querySelector('[data-trash-delete]')
      restore?.addEventListener('click', () => {
        item.hidden = true
        if (notice) notice.textContent = restore.dataset.restored || ''
        syncTrash()
        reset?.focus()
      })
      remove?.addEventListener('click', () => {
        item.hidden = true
        if (notice) {
          notice.textContent = isRu
            ? 'Запись удалена навсегда.'
            : 'Item deleted forever.'
        }
        syncTrash()
        reset?.focus()
      })
    }

    reset?.addEventListener('click', () => {
      for (const item of items) item.hidden = false
      if (notice) notice.textContent = ''
      syncTrash()
    })

    syncTrash()
  }

  // Custom-set builder demo.
  const SETS_POOL = [
    ...Array.from({ length: 12 }, (_, index) => ({
      deck: 'kana',
      type: 'kana',
      script: index < 7 ? 'hiragana' : 'katakana',
      tags: [],
      state:
        index < 6
          ? 'new'
          : index < 9
            ? 'overdue'
            : index === 9
              ? 'mistake'
              : index === 10
                ? 'problem'
                : 'learning',
    })),
    { deck: 'words', type: 'word', script: 'hiragana', tags: ['food'], state: 'learning' },
    { deck: 'words', type: 'word', script: 'hiragana', tags: ['food'], state: 'overdue' },
    { deck: 'words', type: 'word', script: 'katakana', tags: ['food'], state: 'new' },
    { deck: 'words', type: 'word', script: 'hiragana', tags: ['nature'], state: 'overdue' },
    { deck: 'words', type: 'word', script: 'hiragana', tags: ['nature'], state: 'mistake' },
    { deck: 'words', type: 'word', script: 'katakana', tags: [], state: 'problem' },
    { deck: 'words', type: 'verb', script: 'hiragana', tags: ['verb'], state: 'learning' },
    { deck: 'words', type: 'verb', script: 'hiragana', tags: ['verb'], state: 'new' },
    { deck: 'words', type: 'verb', script: 'hiragana', tags: ['verb'], state: 'overdue' },
    { deck: 'words', type: 'adjective', script: 'hiragana', tags: ['nature'], state: 'new' },
    { deck: 'kanji', type: 'kanji', script: 'kanji', tags: ['nature'], state: 'learning' },
    { deck: 'kanji', type: 'kanji', script: 'kanji', tags: ['nature'], state: 'overdue' },
    { deck: 'kanji', type: 'kanji', script: 'kanji', tags: ['nature'], state: 'new' },
    { deck: 'kanji', type: 'kanji', script: 'kanji', tags: ['food'], state: 'mistake' },
    { deck: 'kanji', type: 'kanji', script: 'kanji', tags: [], state: 'problem' },
    { deck: 'kanji', type: 'kanji', script: 'kanji', tags: [], state: 'learning' },
  ]

  for (const demo of document.querySelectorAll('[data-sets-demo]')) {
    const count = demo.querySelector('[data-sets-count]')
    const countLabel = demo.querySelector('[data-sets-count-label]')
    const deckSelect = demo.querySelector('[data-sets-deck]')
    const statusSelect = demo.querySelector('[data-sets-status]')
    const kindSelect = demo.querySelector('[data-sets-kind]')
    const tagSelect = demo.querySelector('[data-sets-tag]')
    const limitSelect = demo.querySelector('[data-sets-limit]')
    const scriptButtons = [...demo.querySelectorAll('[data-sets-script]')]
    const quickButtons = [...demo.querySelectorAll('[data-sets-preset]')]
    const saveButton = demo.querySelector('[data-sets-save]')
    const startButton = demo.querySelector('[data-sets-start]')
    const notice = demo.querySelector('[data-sets-notice]')
    if (
      !(deckSelect instanceof HTMLSelectElement) ||
      !(statusSelect instanceof HTMLSelectElement) ||
      !(kindSelect instanceof HTMLSelectElement) ||
      !(tagSelect instanceof HTMLSelectElement) ||
      !(limitSelect instanceof HTMLSelectElement)
    ) {
      continue
    }

    const isRu = document.documentElement.lang === 'ru'
    let script = 'any'
    const zeroText = isRu
      ? 'Под эти условия не подходит ни одна карточка.'
      : 'No cards match these filters.'
    const cardWord = (value) => {
      if (!isRu) return value === 1 ? 'card' : 'cards'
      const mod10 = value % 10
      const mod100 = value % 100
      if (mod10 === 1 && mod100 !== 11) return 'карточка'
      if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
        return 'карточки'
      }
      return 'карточек'
    }

    const setScript = (next) => {
      script = next
      for (const button of scriptButtons) {
        const active = button.dataset.setsScript === script
        button.classList.toggle('is-active', active)
        button.setAttribute('aria-pressed', String(active))
      }
    }

    const clearQuick = () => {
      for (const button of quickButtons) button.classList.remove('is-active')
    }

    const currentCount = () => {
      const deck = deckSelect.value
      const status = statusSelect.value
      const kind = kindSelect.value
      const tag = tagSelect.value
      const limit = Number(limitSelect.value) || 0
      const matched = SETS_POOL.filter((card) => {
        if (deck !== 'all' && card.deck !== deck) return false
        if (kind !== 'all' && card.type !== kind) return false
        if (kind !== 'kanji' && script !== 'any' && card.script !== script) {
          return false
        }
        if (tag !== 'any' && !card.tags.includes(tag)) return false
        if (status === 'overdue' && card.state !== 'overdue') return false
        if (status === 'new' && card.state !== 'new') return false
        if (status === 'mistakes' && card.state !== 'mistake') return false
        if (status === 'problems' && card.state !== 'problem') return false
        return true
      })
      return limit > 0 ? Math.min(matched.length, limit) : matched.length
    }

    const refresh = () => {
      const value = currentCount()
      if (count) count.textContent = String(value)
      if (countLabel) countLabel.textContent = cardWord(value)
      if (saveButton instanceof HTMLButtonElement) saveButton.disabled = value === 0
      if (startButton instanceof HTMLButtonElement) startButton.disabled = value === 0
      if (notice && value === 0) notice.textContent = zeroText
      else if (notice && notice.textContent === zeroText) notice.textContent = ''
      return value
    }

    for (const select of [deckSelect, statusSelect, kindSelect, tagSelect, limitSelect]) {
      select.addEventListener('change', () => {
        clearQuick()
        refresh()
      })
    }

    for (const button of scriptButtons) {
      button.addEventListener('click', () => {
        clearQuick()
        setScript(button.dataset.setsScript || 'any')
        refresh()
      })
    }

    const presets = {
      overdue: { status: 'overdue', kind: 'all', script: 'any' },
      new: { status: 'new', kind: 'all', script: 'any' },
      mistakes: { status: 'mistakes', kind: 'all', script: 'any' },
      problems: { status: 'problems', kind: 'all', script: 'any' },
      kanji: { status: 'all', kind: 'kanji', script: 'any' },
    }

    for (const button of quickButtons) {
      button.addEventListener('click', () => {
        const preset = presets[button.dataset.setsPreset]
        if (!preset) return
        deckSelect.value = 'all'
        tagSelect.value = 'any'
        statusSelect.value = preset.status
        kindSelect.value = preset.kind
        setScript(preset.script)
        clearQuick()
        button.classList.add('is-active')
        refresh()
      })
    }

    saveButton?.addEventListener('click', () => {
      const value = refresh()
      if (!value || !notice) return
      notice.textContent = isRu
        ? `Набор сохранён в «Мои наборы»: ${value} ${cardWord(value)}.`
        : `Saved to “My sets”: ${value} ${cardWord(value)}.`
    })

    startButton?.addEventListener('click', () => {
      const value = refresh()
      if (!value || !notice) return
      notice.textContent = isRu
        ? `Запуск набора: ${value} ${cardWord(value)}.`
        : `Starting set: ${value} ${cardWord(value)}.`
    })

    refresh()
  }

  // Problem cards demo: pause, resume and study the active list.
  for (const demo of document.querySelectorAll('[data-problems-demo]')) {
    const items = [...demo.querySelectorAll('[data-problem-item]')]
    const active = demo.querySelector('[data-problems-active]')
    const paused = demo.querySelector('[data-problems-paused]')
    const study = demo.querySelector('[data-problems-study]')
    const notice = demo.querySelector('[data-problems-notice]')
    const auto = demo.querySelector('[data-problems-auto]')
    if (!items.length) continue

    const isRu = document.documentElement.lang === 'ru'
    const refresh = () => {
      const pausedCount = items.filter((item) =>
        item.classList.contains('is-paused'),
      ).length
      const activeCount = items.length - pausedCount
      if (active) active.textContent = String(activeCount)
      if (paused) paused.textContent = String(pausedCount)
      if (study instanceof HTMLButtonElement) {
        study.disabled = activeCount === 0
        const template = study.dataset.studyTemplate || 'Study {n}'
        study.textContent = template.replace('{n}', String(activeCount))
      }
      return activeCount
    }

    for (const item of items) {
      const button = item.querySelector('[data-problem-pause]')
      button?.addEventListener('click', () => {
        const isPaused = item.classList.toggle('is-paused')
        if (button instanceof HTMLButtonElement) {
          button.setAttribute('aria-pressed', String(isPaused))
          button.textContent = isPaused
            ? button.dataset.resumeLabel || 'Restore'
            : button.dataset.pauseLabel || 'Suspend'
        }
        if (notice) notice.textContent = ''
        refresh()
      })
    }

    study?.addEventListener('click', () => {
      const activeCount = refresh()
      if (!activeCount || !notice) return
      notice.textContent = isRu
        ? `Сессия: ${activeCount} проблемных ${
            activeCount === 1 ? 'карточка' : activeCount < 5 ? 'карточки' : 'карточек'
          }.`
        : `Session: ${activeCount} problem card${activeCount === 1 ? '' : 's'}.`
    })

    auto?.addEventListener('change', () => {
      if (!(auto instanceof HTMLSelectElement) || !notice) return
      const label = auto.selectedOptions[0]?.textContent?.trim() || ''
      notice.textContent = `${isRu ? 'Автопауза: ' : 'Auto-pause: '}${label.toLocaleLowerCase()}`
    })

    refresh()
  }

  // Per-deck settings demo.
  for (const demo of document.querySelectorAll('[data-deck-settings-demo]')) {
    const allow = demo.querySelector('[data-deck-allow-new]')
    const newInput = demo.querySelector('[data-deck-new]')
    const reviews = demo.querySelector('[data-deck-reviews]')
    const session = demo.querySelector('[data-deck-session]')
    const order = demo.querySelector('[data-deck-order]')
    const modeButtons = [...demo.querySelectorAll('[data-deck-mode-button]')]
    const summary = demo.querySelector('[data-deck-settings-summary]')
    const reset = demo.querySelector('[data-deck-reset]')
    if (
      !(allow instanceof HTMLInputElement) ||
      !(newInput instanceof HTMLInputElement) ||
      !(reviews instanceof HTMLInputElement) ||
      !(session instanceof HTMLSelectElement) ||
      !(order instanceof HTMLSelectElement) ||
      !summary
    ) {
      continue
    }

    const isRu = document.documentElement.lang === 'ru'
    let mode = 'global'

    const clamp = (input) => {
      const min = Number(input.min) || 1
      const max = Number(input.max) || 9999
      const raw = Number(input.value)
      return Number.isFinite(raw) ? Math.min(max, Math.max(min, Math.round(raw))) : min
    }

    const setMode = (next) => {
      mode = next
      for (const button of modeButtons) {
        const activeButton = button.dataset.deckModeButton === mode
        button.classList.toggle('is-active', activeButton)
        button.setAttribute('aria-pressed', String(activeButton))
      }
    }

    const refresh = () => {
      const newValue = allow.checked
        ? String(clamp(newInput))
        : isRu
          ? 'выкл'
          : 'off'
      const reviewsValue = String(clamp(reviews))
      const sessionValue =
        session.selectedOptions[0]?.textContent?.trim().toLocaleLowerCase() || ''
      const modeValue =
        modeButtons
          .find((button) => button.dataset.deckModeButton === mode)
          ?.textContent?.trim()
          .toLocaleLowerCase() || ''
      const template =
        summary.dataset.summaryTemplate ||
        'New: {new} · Reviews: {reviews} · Session: {session} · Mode: {mode}'
      summary.textContent = template
        .replace('{new}', newValue)
        .replace('{reviews}', reviewsValue)
        .replace('{session}', sessionValue)
        .replace('{mode}', modeValue)
    }

    allow.addEventListener('change', () => {
      newInput.disabled = !allow.checked
      refresh()
    })

    for (const input of [newInput, reviews]) {
      input.addEventListener('input', refresh)
      input.addEventListener('change', () => {
        input.value = String(clamp(input))
        refresh()
      })
    }

    session.addEventListener('change', refresh)
    order.addEventListener('change', refresh)

    for (const button of modeButtons) {
      button.addEventListener('click', () => {
        setMode(button.dataset.deckModeButton || 'global')
        refresh()
      })
    }

    reset?.addEventListener('click', () => {
      allow.checked = true
      newInput.disabled = false
      newInput.value = '10'
      reviews.value = '100'
      session.value = '20'
      order.value = 'reviews-first'
      setMode('global')
      refresh()
    })

    setMode(mode)
    newInput.disabled = !allow.checked
    refresh()
  }

  // Reading comfort demo: furigana mode, underlines, glosses and mnemonics.
  for (const demo of document.querySelectorAll('[data-comfort-demo]')) {
    const text = demo.querySelector('.comfort-text')
    const modeButtons = [...demo.querySelectorAll('[data-furigana-mode]')]
    const furiganaToggle = demo.querySelector('[data-comfort-furigana-toggle]')
    const underlines = demo.querySelector('[data-comfort-underlines]')
    const glosses = demo.querySelector('[data-comfort-glosses]')
    const mnemonic = demo.querySelector('[data-comfort-mnemonic]')
    const glossPanel = demo.querySelector('[data-comfort-gloss]')
    const mnemonicPanel = demo.querySelector('[data-comfort-mnemonic-panel]')
    if (!text) continue

    const setFuriganaMode = (next) => {
      demo.dataset.furigana = next
      for (const button of modeButtons) {
        const active = button.dataset.furiganaMode === next
        button.classList.toggle('is-active', active)
        button.setAttribute('aria-pressed', String(active))
      }
      if (furiganaToggle) {
        furiganaToggle.hidden = next !== 'button'
        furiganaToggle.classList.remove('is-on')
        furiganaToggle.setAttribute('aria-pressed', 'false')
      }
      demo.classList.remove('is-furigana-open')
    }

    for (const button of modeButtons) {
      button.addEventListener('click', () => {
        setFuriganaMode(button.dataset.furiganaMode || 'off')
      })
    }

    furiganaToggle?.addEventListener('click', () => {
      const open = demo.classList.toggle('is-furigana-open')
      furiganaToggle.classList.toggle('is-on', open)
      furiganaToggle.setAttribute('aria-pressed', String(open))
    })

    underlines?.addEventListener('click', () => {
      const on = !underlines.classList.contains('is-on')
      underlines.classList.toggle('is-on', on)
      underlines.setAttribute('aria-pressed', String(on))
      text.classList.toggle('is-no-underlines', !on)
    })

    glosses?.addEventListener('click', () => {
      const on = !glosses.classList.contains('is-on')
      glosses.classList.toggle('is-on', on)
      glosses.setAttribute('aria-pressed', String(on))
      text.classList.toggle('is-no-glosses', !on)
      if (glossPanel) glossPanel.hidden = !on
    })

    mnemonic?.addEventListener('click', () => {
      if (!mnemonicPanel) return
      const open = mnemonicPanel.hidden
      mnemonicPanel.hidden = !open
      mnemonic.classList.toggle('is-on', open)
      mnemonic.setAttribute('aria-pressed', String(open))
    })

    setFuriganaMode(demo.dataset.furigana || 'off')
  }
})()
