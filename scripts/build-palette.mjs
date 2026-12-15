import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BASE_CSS_PATH = path.join(ROOT, 'src', 'styles', 'base.css')
const OUT_DIR = path.join(ROOT, 'docs', 'assets', 'palette')

const SECTIONS = [
  {
    title: 'Фон и поверхности',
    tokens: ['--bg', '--bg-deep', '--surface', '--surface-2'],
  },
  {
    title: 'Текст и линии',
    tokens: ['--text', '--text-soft', '--muted', '--line', '--line-strong'],
  },
  {
    title: 'Акцент',
    tokens: ['--accent', '--accent-ink', '--accent-soft'],
  },
  {
    title: 'Семантические статусы',
    tokens: ['--green', '--amber', '--red', '--blue'],
  },
  {
    title: 'Служебные цвета и оверлеи',
    tokens: ['--on-accent', '--scrim', '--scrim-strong'],
  },
  {
    title: 'Шкала активности (heatmap)',
    tokens: ['--heat-0', '--heat-1', '--heat-2', '--heat-3', '--heat-4'],
  },
  {
    title: 'Тени',
    tokens: ['--shadow-sm', '--shadow-md'],
  },
]

const ROLES = {
  '--bg': 'Фон окна и экранов',
  '--bg-deep': 'Глубокий фон и затемнение',
  '--surface': 'Карточки, модалки, панели',
  '--surface-2': 'Поля, вложенные блоки, hover',
  '--text': 'Основной текст; нечётные подчёркивания',
  '--text-soft': 'Вторичный текст, подписи',
  '--muted': 'Метаданные и подсказки',
  '--line': 'Тонкие границы и разделители',
  '--line-strong': 'Усиленные границы, hover и focus',
  '--accent': 'Системный красный: primary, фокус, активное',
  '--accent-ink': 'Контрастный акцент: градиенты, логотип',
  '--accent-soft': 'Мягкая акцентная подложка',
  '--green': 'Успех, правильный ответ, «Легко»',
  '--amber': 'Предупреждение, «Сложно», подсказка',
  '--red': 'Ошибка, опасное действие, «Снова»',
  '--blue': 'Информация, «Хорошо», изучаемые элементы',
  '--on-accent': 'Текст и иконки на заливке акцента и статусов',
  '--scrim': 'Подложка модалок (blur 6px)',
  '--scrim-strong': 'Затемнение тура',
  '--heat-0': 'Нет активности',
  '--heat-1': 'Минимальная активность',
  '--heat-2': 'Низкая активность',
  '--heat-3': 'Средняя активность',
  '--heat-4': 'Высокая активность',
  '--shadow-sm': 'Карточки, поля, небольшие поднятия',
  '--shadow-md': 'Модалки, поповеры, крупные поднятия',
}

const THEMES = {
  light: { label: 'Светлая тема', selector: ':root' },
  dark: { label: 'Тёмная тема', selector: "[data-theme='dark']" },
}

function parseBlock(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\}`))
  if (!match) throw new Error(`Не найден блок ${selector} в base.css`)
  const tokens = new Map()
  for (const token of match[1].matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) {
    tokens.set(`--${token[1]}`, token[2].trim())
  }
  return tokens
}

function readPalette() {
  const css = fs.readFileSync(BASE_CSS_PATH, 'utf8')
  const palettes = {}
  for (const [theme, config] of Object.entries(THEMES)) {
    palettes[theme] = parseBlock(css, config.selector)
  }
  return palettes
}

function xml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function parseColor(value, tokens) {
  let input = value
  const mix = input.match(
    /^color-mix\(in srgb,\s*var\((--[a-z0-9-]+)\)\s+(\d+)%,\s*transparent\)$/i,
  )
  if (mix) {
    const inner = parseColor(tokens.get(mix[1]) ?? mix[1], tokens)
    if (!inner) return null
    return { ...inner, a: inner.a * (Number(mix[2]) / 100) }
  }
  if (input.startsWith('var(')) {
    const name = input.match(/var\((--[a-z0-9-]+)\)/)?.[1]
    return name ? parseColor(tokens.get(name) ?? '', tokens) : null
  }
  const hex = input.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    const raw =
      hex[1].length === 3
        ? hex[1]
            .split('')
            .map((char) => char + char)
            .join('')
        : hex[1]
    return {
      r: parseInt(raw.slice(0, 2), 16),
      g: parseInt(raw.slice(2, 4), 16),
      b: parseInt(raw.slice(4, 6), 16),
      a: 1,
    }
  }
  const rgb = input.match(
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i,
  )
  if (rgb) {
    return {
      r: Number(rgb[1]),
      g: Number(rgb[2]),
      b: Number(rgb[3]),
      a: rgb[4] === undefined ? 1 : Number(rgb[4]),
    }
  }
  return null
}

function colorAttr(color) {
  return `fill="rgb(${color.r}, ${color.g}, ${color.b})" fill-opacity="${color.a}"`
}

function parseShadow(value) {
  const match = value.match(
    /(-?[\d.]+)(?:px)?\s+(-?[\d.]+)(?:px)?\s+([\d.]+)px\s+(rgba?\([^)]+\))/,
  )
  if (!match) return null
  const color = parseColor(match[4], new Map())
  return {
    dx: Number(match[1]),
    dy: Number(match[2]),
    blur: Number(match[3]),
    color: color ?? { r: 0, g: 0, b: 0, a: 1 },
  }
}

function renderSvg(theme, tokens) {
  const width = 1480
  const margin = 36
  const rowHeight = 66
  const rowGap = 7
  const sectionGap = 24
  const surface = tokens.get('--surface') ?? '#ffffff'
  const line = tokens.get('--line-strong') ?? 'rgba(0, 0, 0, 0.16)'
  const bg = tokens.get('--bg') ?? '#ffffff'
  const text = tokens.get('--text') ?? '#1d1b18'
  const textSoft = tokens.get('--text-soft') ?? text
  const muted = tokens.get('--muted') ?? textSoft

  let y = 36
  const body = []

  body.push(
    `<text x="${margin}" y="${y + 22}" font-family="'Segoe UI', Arial, sans-serif" font-size="12" font-weight="700" letter-spacing="1.6" fill="${xml(muted)}">КОТОБА</text>`,
    `<text x="${margin}" y="${y + 60}" font-family="'Segoe UI', Arial, sans-serif" font-size="30" font-weight="700" fill="${xml(text)}">Системная палитра — ${xml(THEMES[theme].label.toLowerCase())}</text>`,
    `<text x="${margin}" y="${y + 84}" font-family="'Segoe UI', Arial, sans-serif" font-size="12.5" fill="${xml(muted)}">Сгенерировано из src/styles/base.css · npm run palette:build · вручную не редактировать</text>`,
  )
  y += 116

  const defs = []
  for (const token of ['--shadow-sm', '--shadow-md']) {
    const shadow = parseShadow(tokens.get(token) ?? '')
    if (!shadow) continue
    const id = `shadow-${token.replace(/^--/, '')}`
    defs.push(
      `<filter id="${id}" x="-80%" y="-80%" width="260%" height="260%"><feDropShadow dx="${shadow.dx}" dy="${shadow.dy}" stdDeviation="${shadow.blur / 2}" flood-color="rgb(${shadow.color.r}, ${shadow.color.g}, ${shadow.color.b})" flood-opacity="${shadow.color.a}"/></filter>`,
    )
  }

  for (const section of SECTIONS) {
    body.push(
      `<text x="${margin}" y="${y + 14}" font-family="'Segoe UI', Arial, sans-serif" font-size="13" font-weight="700" fill="${xml(textSoft)}">${xml(section.title)}</text>`,
      `<line x1="${margin + section.title.length * 9 + 18}" y1="${y + 9}" x2="${width - margin}" y2="${y + 9}" stroke="${xml(line)}" stroke-width="1"/>`,
    )
    y += 28

    for (const token of section.tokens) {
      const value = tokens.get(token)
      if (value === undefined) {
        throw new Error(`В теме ${theme} нет токена ${token}`)
      }
      const swatchX = margin + 16
      const swatchY = y + 11
      const swatchSize = 44
      const tokenX = swatchX + swatchSize + 18
      const valueX = 700
      body.push(
        `<rect x="${margin}" y="${y}" width="${width - margin * 2}" height="${rowHeight}" rx="12" fill="${xml(surface)}" stroke="${xml(line)}" stroke-width="1"/>`,
      )
      if (token.startsWith('--shadow-')) {
        const id = `shadow-${token.replace(/^--/, '')}`
        body.push(
          `<rect x="${swatchX}" y="${swatchY}" width="${swatchSize}" height="${swatchSize}" rx="9" fill="${xml(surface)}" stroke="${xml(line)}" stroke-width="1" filter="url(#${id})"/>`,
        )
      } else {
        const color = parseColor(value, tokens)
        if (color) {
          body.push(
            `<rect x="${swatchX}" y="${swatchY}" width="${swatchSize}" height="${swatchSize}" rx="9" ${colorAttr(color)} stroke="${xml(line)}" stroke-width="1"/>`,
          )
        } else {
          body.push(
            `<rect x="${swatchX}" y="${swatchY}" width="${swatchSize}" height="${swatchSize}" rx="9" fill="none" stroke="${xml(line)}" stroke-width="1"/>`,
          )
        }
      }
      body.push(
        `<text x="${tokenX}" y="${y + 27}" font-family="'Cascadia Mono', Consolas, monospace" font-size="15" font-weight="700" fill="${xml(text)}">${xml(token)}</text>`,
        `<text x="${tokenX}" y="${y + 47}" font-family="'Segoe UI', Arial, sans-serif" font-size="12.5" fill="${xml(textSoft)}">${xml(ROLES[token] ?? '')}</text>`,
        `<text x="${valueX}" y="${y + 38}" font-family="'Cascadia Mono', Consolas, monospace" font-size="11.5" fill="${xml(muted)}">${xml(value)}</text>`,
      )
      y += rowHeight + rowGap
    }
    y += sectionGap - rowGap
  }

  const height = Math.ceil(y + 18)
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Системная палитра Котобы — ${xml(THEMES[theme].label.toLowerCase())}">
<defs>${defs.join('')}</defs>
<rect width="${width}" height="${height}" fill="${xml(bg)}"/>
${body.join('\n')}
</svg>
`
}

function build() {
  const palettes = readPalette()
  return Object.fromEntries(
    Object.keys(THEMES).map((theme) => [
      theme,
      renderSvg(theme, palettes[theme]),
    ]),
  )
}

const check = process.argv.includes('--check')
const generated = build()

if (check) {
  const stale = []
  for (const [theme, svg] of Object.entries(generated)) {
    const file = path.join(OUT_DIR, `${theme}.svg`)
    const current = fs.existsSync(file)
      ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
      : null
    if (current !== svg) stale.push(path.relative(ROOT, file))
  }
  if (stale.length) {
    console.error(`Палитра устарела: ${stale.join(', ')}. Запустите npm run palette:build.`)
    process.exit(1)
  }
  console.log('Палитра актуальна.')
} else {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  for (const [theme, svg] of Object.entries(generated)) {
    const file = path.join(OUT_DIR, `${theme}.svg`)
    fs.writeFileSync(file, svg, 'utf8')
    console.log(`Записан ${path.relative(ROOT, file)}`)
  }
}
