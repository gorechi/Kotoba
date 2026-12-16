import type { Card, CardReading, CardTemplate, Deck } from '../types'
import type { WordHint } from './analysis'
import { isProtectedDeck } from './content'
import { isSingleKanji } from './card-text'
import { uid } from './utils'

export interface TextCardProposal {
  /** Форма, которая встретилась в тексте. */
  surface: string
  /** Базовая форма для карточки. */
  front: string
  template: CardTemplate
  /** Написание каной для слово-подобных шаблонов. */
  kanaForm?: string
  /** Транскрипция для поля «Чтение». */
  reading: string
  /** Чтения кандзи для шаблона «Кандзи». */
  readings?: CardReading[]
}

interface DeckGroup {
  id: 'kanji' | 'verb' | 'adjective' | 'word' | 'phrase' | 'other'
  labelKey: string
  decks: Deck[]
}

function normalizeValue(value: string): string {
  return value.trim().normalize('NFC')
}

function templateFromKinds(hint: Extract<WordHint, { status: 'found' }>): CardTemplate {
  const templates = new Set<CardTemplate>()
  for (const kind of hint.kinds) {
    if (kind === 'other') continue
    if (kind === 'verb') templates.add('verb')
    else if (kind === 'adjective' || kind === 'naAdjective') {
      templates.add('adjective')
    } else templates.add('word')
  }
  if (templates.size === 1) return [...templates][0]
  return 'word'
}

function readingFromWordHint(hint: Extract<WordHint, { status: 'found' }>) {
  return hint.lemmaReading ?? hint.formReading
}

function kanjiReadings(
  hint: Extract<WordHint, { status: 'kanji' }>,
): CardReading[] {
  return [
    ...hint.on.map((reading) => ({
      id: uid('reading'),
      kana: reading.kana,
      transcription: reading.transcription,
      type: 'on' as const,
    })),
    ...hint.kun.map((reading) => ({
      id: uid('reading'),
      kana: reading.kana,
      transcription: reading.transcription,
      type: 'kun' as const,
    })),
  ]
}

/** Строит предложение карточки из разбора слова в тексте. */
export function proposalFromHint(hint: WordHint): TextCardProposal {
  const surface = hint.surface.trim()

  if (isSingleKanji(surface)) {
    return {
      surface,
      front: surface,
      template: 'kanji',
      reading: '',
      readings: hint.status === 'kanji' ? kanjiReadings(hint) : undefined,
    }
  }

  if (hint.status === 'kanji') {
    return {
      surface,
      front: surface,
      template: 'kanji',
      reading: '',
      readings: kanjiReadings(hint),
    }
  }

  if (hint.status === 'found') {
    const front = hint.lemma || surface
    const template = templateFromKinds(hint)
    const reading = readingFromWordHint(hint)
    return {
      surface,
      front,
      template,
      ...(reading?.kana ? { kanaForm: reading.kana } : {}),
      reading: reading?.transcription ?? '',
    }
  }

  return {
    surface,
    front: surface,
    template: 'word',
    reading: '',
  }
}

/** Карточки, которые уже покрывают это написание, лемму или кану. */
export function findTextCardDuplicates(
  cards: Card[],
  proposal: TextCardProposal,
): Card[] {
  const values = new Set(
    [
      proposal.front,
      proposal.surface,
      proposal.template === 'kanji' ? '' : (proposal.kanaForm ?? ''),
    ]
      .filter(Boolean)
      .map(normalizeValue),
  )
  if (values.size === 0) return []
  return cards.filter((card) =>
    [card.front, card.kanaForm ?? '', card.kanjiForm ?? ''].some((value) => {
      const normalized = normalizeValue(value)
      return normalized && values.has(normalized)
    }),
  )
}

/**
 * Подбирает колоды для нового слова по шаблону и группирует их.
 * Защищённые колоды не предлагаются.
 */
export function deckGroupsForCard(
  template: CardTemplate,
  decks: Deck[],
): DeckGroup[] {
  const active = decks.filter((deck) => !isProtectedDeck(deck))
  const group = (
    id: DeckGroup['id'],
    labelKey: string,
    items: Deck[],
  ): DeckGroup[] => (items.length ? [{ id, labelKey, decks: items }] : [])

  if (template === 'kanji') {
    return group(
      'kanji',
      'texts.deckGroupKanji',
      active.filter((deck) => deck.defaultTemplate === 'kanji'),
    )
  }

  if (template === 'phrase') {
    return [
      ...group(
        'phrase',
        'texts.deckGroupPhrase',
        active.filter((deck) => deck.defaultTemplate === 'phrase'),
      ),
      ...group(
        'other',
        'texts.deckGroupOther',
        active.filter((deck) => deck.defaultTemplate !== 'phrase'),
      ),
    ]
  }

  if (template === 'verb' || template === 'adjective') {
    const primaryTemplate = template
    return [
      ...group(
        primaryTemplate,
        primaryTemplate === 'verb'
          ? 'texts.deckGroupVerb'
          : 'texts.deckGroupAdjective',
        active.filter((deck) => deck.defaultTemplate === primaryTemplate),
      ),
      ...group(
        'other',
        'texts.deckGroupOther',
        active.filter(
          (deck) =>
            deck.defaultTemplate !== 'kanji' &&
            deck.defaultTemplate !== primaryTemplate,
        ),
      ),
    ]
  }

  return [
    ...group(
      'word',
      'texts.deckGroupWord',
      active.filter((deck) => deck.defaultTemplate === 'word'),
    ),
    ...group(
      'other',
      'texts.deckGroupVerbAdjective',
      active.filter(
        (deck) =>
          deck.defaultTemplate === 'verb' ||
          deck.defaultTemplate === 'adjective',
      ),
    ),
  ]
}
