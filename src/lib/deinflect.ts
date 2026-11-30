/**
 * Обратное спряжение (деинфлексия) для японских глаголов и прилагательных.
 *
 * Мы не порождаем все формы из словарной карточки, а наоборот: берём форму
 * из текста и откатываем окончания, пока не получим словарные кандидаты.
 * Кандидатов может быть несколько — окончательная проверка идёт по карточкам
 * пользователя, поэтому лишние варианты просто не находятся.
 */

type Rule = {
  suffix: string
  apply: (stem: string) => string[]
}

const A_TO_U: Record<string, string> = {
  わ: 'う',
  か: 'く',
  が: 'ぐ',
  さ: 'す',
  た: 'つ',
  な: 'ぬ',
  ば: 'ぶ',
  ま: 'む',
  ら: 'る',
}

const A_PASSIVE_TO_U: Record<string, string> = { ...A_TO_U }

const I_TO_U: Record<string, string> = {
  い: 'う',
  き: 'く',
  ぎ: 'ぐ',
  し: 'す',
  ち: 'つ',
  に: 'ぬ',
  び: 'ぶ',
  み: 'む',
  り: 'る',
}

const E_TO_U: Record<string, string> = {
  え: 'う',
  け: 'く',
  げ: 'ぐ',
  せ: 'す',
  て: 'つ',
  ね: 'ぬ',
  べ: 'ぶ',
  め: 'む',
  れ: 'る',
}

const O_TO_U: Record<string, string> = {
  お: 'う',
  こ: 'く',
  ご: 'ぐ',
  そ: 'す',
  と: 'つ',
  の: 'ぬ',
  ぼ: 'ぶ',
  も: 'む',
  ろ: 'る',
}

const O_ROW_KEYS = new Set(Object.keys(O_TO_U))
const E_ROW_KEYS = new Set(Object.keys(E_TO_U))

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))]
}

function mapLast(stem: string, map: Record<string, string>): string[] {
  if (!stem) return []
  const last = stem.slice(-1)
  const mapped = map[last]
  return mapped ? [stem.slice(0, -1) + mapped] : []
}

function ichidan(stem: string): string[] {
  return stem ? [stem + 'る'] : []
}

function suruCompound(stem: string): string[] {
  if (!stem) return []
  return stem.endsWith('し') ? [stem.slice(0, -1) + 'する'] : []
}

function masuCandidates(stem: string): string[] {
  const out = [
    ...mapLast(stem, I_TO_U),
    ...ichidan(stem),
    ...suruCompound(stem),
  ]
  if (stem === '来') out.push('来る')
  if (stem === 'こ') out.push('くる')
  return unique(out)
}

function naiCandidates(stem: string): string[] {
  const out = [
    ...mapLast(stem, A_TO_U),
    ...ichidan(stem),
    ...suruCompound(stem),
  ]
  if (stem === '来') out.push('来る')
  if (stem === 'こ') out.push('くる')
  return unique(out)
}

function teCandidates(stem: string, voiced: boolean): string[] {
  if (!stem) return []
  const last = stem.slice(-1)
  const out: string[] = []

  if (last === 'っ') {
    if (!voiced) {
      out.push(
        stem.slice(0, -1) + 'う',
        stem.slice(0, -1) + 'つ',
        stem.slice(0, -1) + 'る',
      )
      if (stem.endsWith('行っ')) out.push(stem.slice(0, -2) + '行く')
    }
  } else if (last === 'い') {
    out.push(stem.slice(0, -1) + (voiced ? 'ぐ' : 'く'))
    out.push(...ichidan(stem))
  } else if (last === 'ん' && voiced) {
    out.push(
      stem.slice(0, -1) + 'む',
      stem.slice(0, -1) + 'ぶ',
      stem.slice(0, -1) + 'ぬ',
    )
    out.push(...ichidan(stem))
  } else if (last === 'し') {
    if (!voiced) {
      out.push(stem.slice(0, -1) + 'す')
      out.push(...suruCompound(stem))
      out.push(...ichidan(stem))
    }
  } else {
    out.push(...ichidan(stem))
    if (stem === '来') out.push('来る')
  }

  return unique(out)
}

function adjectiveStem(stem: string): string[] {
  return stem ? [stem + 'い'] : []
}

function addU(stem: string, kana: string): string[] {
  return stem ? [stem + kana] : []
}

const rules: Rule[] = []

function add(suffix: string, apply: (stem: string) => string[]) {
  rules.push({ suffix, apply })
}

// Особые случаи, которые нельзя вывести общими правилами.
add('行った', () => ['行く'])
add('行って', () => ['行く'])
add('よかった', () => ['いい', 'よい'])
add('よくなかった', () => ['いい', 'よい'])
add('よくない', () => ['いい', 'よい'])
add('よければ', () => ['いい', 'よい'])
add('よくて', () => ['いい', 'よい'])
add('よく', () => ['いい', 'よい'])
add('来い', () => ['来る'])
add('こい', () => ['くる'])
add('こない', () => ['くる'])
add('こなかった', () => ['くる'])
add('こられる', () => ['くる'])
add('こさせる', () => ['くる'])
add('くれば', () => ['くる'])
add('こよう', () => ['くる'])
add('しろ', (stem) =>
  stem === '' || stem === 'し'
    ? ['する']
    : suruCompound(stem),
)
add('すれば', (stem) =>
  stem === '' || stem === 'し'
    ? ['する']
    : suruCompound(stem),
)

// Вежливые формы.
add('ませんでした', masuCandidates)
add('ません', masuCandidates)
add('ました', masuCandidates)
add('ましょう', masuCandidates)
add('ます', masuCandidates)

// Желание, одновременность, намерение.
add('たくなかった', masuCandidates)
add('たくない', masuCandidates)
add('たかった', masuCandidates)
add('たい', masuCandidates)
add('ながら', masuCandidates)
add('なさい', masuCandidates)
add('そう', (stem) =>
  unique([...masuCandidates(stem), ...adjectiveStem(stem)]),
)
add('すぎなかった', (stem) =>
  unique([...masuCandidates(stem), ...adjectiveStem(stem)]),
)
add('すぎない', (stem) =>
  unique([...masuCandidates(stem), ...adjectiveStem(stem)]),
)
add('すぎます', (stem) =>
  unique([...masuCandidates(stem), ...adjectiveStem(stem)]),
)
add('すぎて', (stem) =>
  unique([...masuCandidates(stem), ...adjectiveStem(stem)]),
)
add('すぎた', (stem) =>
  unique([...masuCandidates(stem), ...adjectiveStem(stem)]),
)
add('すぎる', (stem) =>
  unique([...masuCandidates(stem), ...adjectiveStem(stem)]),
)

// Служебные глаголы после て-формы.
add('ていませんでした', (stem) => teCandidates(stem, false))
add('ていました', (stem) => teCandidates(stem, false))
add('ていません', (stem) => teCandidates(stem, false))
add('ています', (stem) => teCandidates(stem, false))
add('ていて', (stem) => teCandidates(stem, false))
add('ていた', (stem) => teCandidates(stem, false))
add('ている', (stem) => teCandidates(stem, false))
add('でいませんでした', (stem) => teCandidates(stem, true))
add('でいました', (stem) => teCandidates(stem, true))
add('でいません', (stem) => teCandidates(stem, true))
add('でいます', (stem) => teCandidates(stem, true))
add('でいて', (stem) => teCandidates(stem, true))
add('でいた', (stem) => teCandidates(stem, true))
add('でいる', (stem) => teCandidates(stem, true))

add('てしまいました', (stem) => teCandidates(stem, false))
add('てしまって', (stem) => teCandidates(stem, false))
add('てしまった', (stem) => teCandidates(stem, false))
add('てしまいます', (stem) => teCandidates(stem, false))
add('てしまう', (stem) => teCandidates(stem, false))
add('でしまった', (stem) => teCandidates(stem, true))
add('でしまう', (stem) => teCandidates(stem, true))

add('ておきます', (stem) => teCandidates(stem, false))
add('ておいて', (stem) => teCandidates(stem, false))
add('ておいた', (stem) => teCandidates(stem, false))
add('ておく', (stem) => teCandidates(stem, false))
add('でおきます', (stem) => teCandidates(stem, true))
add('でおいて', (stem) => teCandidates(stem, true))
add('でおいた', (stem) => teCandidates(stem, true))
add('でおく', (stem) => teCandidates(stem, true))

add('てみます', (stem) => teCandidates(stem, false))
add('てみて', (stem) => teCandidates(stem, false))
add('てみた', (stem) => teCandidates(stem, false))
add('てみる', (stem) => teCandidates(stem, false))
add('でみる', (stem) => teCandidates(stem, true))

add('てくれます', (stem) => teCandidates(stem, false))
add('てくれて', (stem) => teCandidates(stem, false))
add('てくれた', (stem) => teCandidates(stem, false))
add('てくれる', (stem) => teCandidates(stem, false))
add('でくれる', (stem) => teCandidates(stem, true))

add('てあげます', (stem) => teCandidates(stem, false))
add('てあげて', (stem) => teCandidates(stem, false))
add('てあげた', (stem) => teCandidates(stem, false))
add('てあげる', (stem) => teCandidates(stem, false))
add('であげる', (stem) => teCandidates(stem, true))

add('てもらいます', (stem) => teCandidates(stem, false))
add('てもらって', (stem) => teCandidates(stem, false))
add('てもらった', (stem) => teCandidates(stem, false))
add('てもらう', (stem) => teCandidates(stem, false))
add('でもらう', (stem) => teCandidates(stem, true))

add('てあります', (stem) => teCandidates(stem, false))
add('てあって', (stem) => teCandidates(stem, false))
add('てあった', (stem) => teCandidates(stem, false))
add('てある', (stem) => teCandidates(stem, false))

add('てください', (stem) => teCandidates(stem, false))
add('でください', (stem) => teCandidates(stem, true))

// Условные и уступительные конструкции.
add('ても', (stem) => teCandidates(stem, false))
add('でも', (stem) => teCandidates(stem, true))
add('ては', (stem) => teCandidates(stem, false))
add('では', (stem) => teCandidates(stem, true))
add('たら', (stem) => teCandidates(stem, false))
add('だら', (stem) => teCandidates(stem, true))
add('たり', (stem) => teCandidates(stem, false))
add('だり', (stem) => teCandidates(stem, true))

// Отрицание.
add('なかった', naiCandidates)
add('なくて', naiCandidates)
add('なければ', naiCandidates)
add('ないで', naiCandidates)
add('ない', naiCandidates)
add('なきゃ', naiCandidates)
add('なくちゃ', naiCandidates)
add('ずに', naiCandidates)
add('ず', naiCandidates)

// Потенциал, пассив, каузатив.
add('させられる', (stem) =>
  unique([
    ...(stem === '' ? ['する'] : []),
    ...ichidan(stem),
    ...(stem ? [stem + 'する'] : []),
    ...suruCompound(stem),
    ...mapLast(stem, A_PASSIVE_TO_U),
  ]),
)
add('せられる', (stem) =>
  unique([...mapLast(stem, A_PASSIVE_TO_U), ...ichidan(stem), ...suruCompound(stem)]),
)
add('される', (stem) =>
  unique([
    ...(stem === '' ? ['する'] : []),
    ...mapLast(stem, A_PASSIVE_TO_U),
    ...(stem ? [stem + 'する'] : []),
    ...suruCompound(stem),
  ]),
)
add('させる', (stem) =>
  unique([
    ...(stem === '' ? ['する'] : []),
    ...ichidan(stem),
    ...(stem ? [stem + 'する'] : []),
    ...suruCompound(stem),
  ]),
)
add('せる', (stem) =>
  unique([
    ...mapLast(stem, A_PASSIVE_TO_U),
    ...(stem ? [stem + 'す'] : []),
    ...ichidan(stem),
  ]),
)
add('られる', (stem) =>
  unique([...ichidan(stem), ...mapLast(stem, A_PASSIVE_TO_U)]),
)
add('れる', (stem) =>
  unique([...mapLast(stem, A_PASSIVE_TO_U), ...ichidan(stem)]),
)
add('す', (stem) => mapLast(stem, A_PASSIVE_TO_U))
add('させ', (stem) => unique([...ichidan(stem), ...suruCompound(stem)]))
add('せ', (stem) => unique([...mapLast(stem, A_PASSIVE_TO_U), ...ichidan(stem)]))

// Потенциальная форма годан-глаголов.
add('けない', (stem) => addU(stem, 'く'))
add('せない', (stem) => addU(stem, 'す'))
add('てない', (stem) => addU(stem, 'つ'))
add('ねない', (stem) => addU(stem, 'ぬ'))
add('べない', (stem) => addU(stem, 'ぶ'))
add('めない', (stem) => addU(stem, 'む'))
add('れない', (stem) => ichidan(stem))
add('げない', (stem) => addU(stem, 'ぐ'))
add('ける', (stem) => addU(stem, 'く'))
add('てる', (stem) => addU(stem, 'つ'))
add('ねる', (stem) => addU(stem, 'ぬ'))
add('べる', (stem) => addU(stem, 'ぶ'))
add('める', (stem) => addU(stem, 'む'))
add('げる', (stem) => addU(stem, 'ぐ'))

// Волитивная форма.
add('こう', (stem) => addU(stem, 'く'))
add('そう', (stem) => addU(stem, 'す'))
add('とう', (stem) => addU(stem, 'つ'))
add('のう', (stem) => addU(stem, 'ぬ'))
add('ぼう', (stem) => addU(stem, 'ぶ'))
add('もう', (stem) => addU(stem, 'む'))
add('ろう', (stem) => addU(stem, 'る'))
add('おう', (stem) =>
  stem && !O_ROW_KEYS.has(stem.slice(-1)) ? addU(stem, 'う') : [],
)
add('よう', (stem) => unique([...ichidan(stem), ...suruCompound(stem)]))

// Условная форма.
add('ければ', (stem) => adjectiveStem(stem))
add('れば', (stem) => ichidan(stem))
add('けば', (stem) => addU(stem, 'く'))
add('せば', (stem) => addU(stem, 'す'))
add('てば', (stem) => addU(stem, 'つ'))
add('ねば', (stem) => addU(stem, 'ぬ'))
add('べば', (stem) => addU(stem, 'ぶ'))
add('めば', (stem) => addU(stem, 'む'))
add('げば', (stem) => addU(stem, 'ぐ'))
add('えば', (stem) =>
  stem && !E_ROW_KEYS.has(stem.slice(-1)) ? addU(stem, 'う') : [],
)

// Прилагательные.
add('くなかった', (stem) => adjectiveStem(stem))
add('くない', (stem) => adjectiveStem(stem))
add('くて', (stem) => adjectiveStem(stem))
add('かったら', (stem) => adjectiveStem(stem))
add('かった', (stem) => adjectiveStem(stem))
add('くなる', (stem) => adjectiveStem(stem))
add('くする', (stem) => adjectiveStem(stem))

// Общие て- и た-формы. Идут последними: более длинные суффиксы уже
// проверились и дают более вероятных кандидатов.
add('て', (stem) => teCandidates(stem, false))
add('で', (stem) => teCandidates(stem, true))
add('た', (stem) => teCandidates(stem, false))
add('だ', (stem) => teCandidates(stem, true))

rules.sort((a, b) => b.suffix.length - a.suffix.length)

const SUFFIXES = rules.map((rule) => rule.suffix)

/** Есть ли у формы окончание, которое мы умеем разбирать. */
export function isInflectable(surface: string): boolean {
  return SUFFIXES.some(
    (suffix) => surface.length >= suffix.length && surface.endsWith(suffix),
  )
}

/**
 * Возвращает поверхностную форму и всех кандидатов, полученных обратным
 * спряжением. Первые кандидаты — самые прямые.
 */
export function deinflect(surface: string): string[] {
  const start = surface.trim()
  if (!start) return []

  const seen = new Set<string>([start])
  const result: string[] = [start]
  let frontier = [start]

  for (let depth = 0; depth < 5 && frontier.length > 0; depth += 1) {
    const next: string[] = []
    for (const form of frontier) {
      for (const rule of rules) {
        if (!form.endsWith(rule.suffix)) continue
        const stem = form.slice(0, form.length - rule.suffix.length)
        for (const candidate of rule.apply(stem)) {
          if (!candidate || seen.has(candidate)) continue
          seen.add(candidate)
          result.push(candidate)
          next.push(candidate)
        }
      }
    }
    frontier = next
    if (result.length > 200) break
  }

  return result
}
