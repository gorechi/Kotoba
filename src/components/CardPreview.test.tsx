// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { CardPreview } from './CardPreview'
import { makeCard, makeDeck } from '../test/factories'
import type { Card } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: {
      cards: [] as Card[],
    },
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('../lib/tts', () => ({
  speakJa: vi.fn(async () => ({ ok: true })),
}))

beforeEach(() => {
  store.data.cards = []
})

afterEach(cleanup)

describe('CardPreview', () => {
  it('показывает карточку и слова с этим кандзи', () => {
    store.data.cards = [
      makeCard({
        id: 'word-water',
        deckId: 'deck-1',
        front: '水曜',
        template: 'word',
        reading: 'suiyou',
        meaning: 'среда',
      }),
    ]

    const card = makeCard({
      front: '水',
      template: 'kanji',
      reading: '',
      tags: ['N5'],
      readings: [
        { id: 'reading-1', kana: 'みず', transcription: 'mizu' },
      ],
    })

    render(
      <CardPreview
        card={card}
        deck={makeDeck({ name: 'Кандзи' })}
        onClose={() => {}}
      />,
    )

    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('水')).toBeTruthy()
    expect(screen.getByText('browser.previewTitle')).toBeTruthy()
    expect(screen.getByText('Кандзи')).toBeTruthy()
    expect(screen.getByText('N5').className).toBe('tag-chip')
    expect(screen.getByText('kanjiForm.words')).toBeTruthy()
    expect(screen.getByText('水曜 — suiyou — среда')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'session.listen' })).toBeTruthy()
  })
})
