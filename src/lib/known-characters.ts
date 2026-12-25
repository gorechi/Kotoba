import type { Card } from '../types'
import { kanaCellStatus } from './kana-map'

export interface KnownCharacterIndex {
  now: number
  /** Карточки каны и кандзи, сгруппированные по своему знаку. */
  cardsByCharacter: Map<string, Card[]>
}

/**
 * Мелкие знаки и знаки удлинения не имеют отдельных карточек в азбуках.
 * Они входят в слог вместе с предыдущим знаком, поэтому проверять их отдельно нельзя.
 */
const IGNORED_KANA = new Set([
  'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'っ', 'ゃ', 'ゅ', 'ょ', 'ゎ', 'ゕ', 'ゖ',
  'ァ', 'ィ', 'ゥ', 'ェ', 'ォ', 'ッ', 'ャ', 'ュ', 'ョ', 'ヮ', 'ヵ', 'ヶ',
  'ー', 'ゝ', 'ゞ', 'ヽ', 'ヾ', '・', '゛', '゜', '゠', '〜',
  '\u3099', '\u309A', '\u309B', '\u309C',
])

function codePoint(char: string): number {
  return char.codePointAt(0) ?? 0
}

/** Кана, включая мелкие знаки и знаки удлинения. */
function isKanaCharacter(char: string): boolean {
  const code = codePoint(char)
  return code >= 0x3041 && code <= 0x30ff
}

/** Иероглифы, для которых в приложении может быть карточка кандзи. */
function isKanjiCharacter(char: string): boolean {
  const code = codePoint(char)
  return (
    (code >= 0x3400 && code <= 0x4dbf) ||
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0x20000 && code <= 0x2fa1f)
  )
}

/**
 * Знаки, которые нужно знать, чтобы прочитать написание карточки.
 * Пунктуация, латиница и служебные знаки вроде «々» не учитываются.
 */
export function cardCharacters(front: string): string[] {
  const result = new Set<string>()
  for (const char of front.normalize('NFC')) {
    if (IGNORED_KANA.has(char)) continue
    if (isKanaCharacter(char) || isKanjiCharacter(char)) result.add(char)
  }
  return [...result]
}

/** Собирает индекс карточек каны и кандзи по знаку. */
export function buildKnownCharacterIndex(
  cards: Card[],
  now = Date.now(),
): KnownCharacterIndex {
  const cardsByCharacter = new Map<string, Card[]>()
  for (const card of cards) {
    if (card.template !== 'kana' && card.template !== 'kanji') continue
    const character = card.front.trim()
    if ([...character].length !== 1) continue
    const list = cardsByCharacter.get(character)
    if (list) list.push(card)
    else cardsByCharacter.set(character, [card])
  }
  return { now, cardsByCharacter }
}

/** Знак изучен, если хотя бы одна его карточка зелёная на карте каны. */
export function isCharacterKnown(
  character: string,
  index: KnownCharacterIndex,
): boolean {
  const cards = index.cardsByCharacter.get(character)
  return Boolean(cards?.some((card) => kanaCellStatus(card, index.now) === 'learned'))
}

/** Есть ли в тексте хотя бы один кандзи, который ещё не изучен. */
export function hasUnknownKanji(text: string, index: KnownCharacterIndex): boolean {
  for (const char of text.normalize('NFC')) {
    if (isKanjiCharacter(char) && !isCharacterKnown(char, index)) return true
  }
  return false
}

/**
 * Карточка состоит только из изученных знаков.
 * Карточки без японских знаков не проходят: непонятно, что в них проверять.
 */
export function hasOnlyKnownCharacters(
  card: Card,
  index: KnownCharacterIndex,
): boolean {
  const characters = cardCharacters(card.front)
  if (!characters.length) return false
  return characters.every((character) => isCharacterKnown(character, index))
}
