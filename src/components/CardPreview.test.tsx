// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { CardPreview } from './CardPreview'
import { KanjiStudyProvider } from '../lib/study-launch'
import { makeCard, makeDeck, makeSrs } from '../test/factories'
import type { Card, Deck } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: {
      cards: [] as Card[],
      decks: [] as Deck[],
      settings: {
        defaultTranscription: 'romaji',
        duplicateAction: 'ask',
        furigana: 'off' as 'off' | 'button' | 'always',
        furiganaUnknownOnly: false,
        studyScript: 'kanji' as 'kanji' | 'hiragana' | 'katakana' | 'both',
      },
    },
    update: vi.fn(),
    trackWork: vi.fn(),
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

vi.mock('./FitText', () => ({
  FitText: () => null,
}))

beforeEach(() => {
  store.data.cards = []
  store.data.decks = []
  store.data.settings.furigana = 'off'
  store.data.settings.furiganaUnknownOnly = false
  store.update.mockClear()
})

afterEach(cleanup)

function containerRuby() {
  const ruby = document.querySelector('.furigana')
  if (!ruby) return null
  return {
    text: ruby.textContent,
    reading: ruby.getAttribute('data-furigana'),
  }
}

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

  it('запускает чтение и письмо из слов с кандзи в просмотре', () => {
    store.data.cards = [
      makeCard({
        id: 'word-wednesday',
        deckId: 'deck-1',
        template: 'word',
        front: '水曜',
        kanjiForm: '水曜',
        reading: 'suiyou',
        meaning: 'среда',
      }),
    ]
    const launch = vi.fn(() => true)
    const onClose = vi.fn()
    render(
      <KanjiStudyProvider value={launch}>
        <CardPreview
          card={makeCard({
            id: 'kanji-water',
            deckId: 'deck-1',
            template: 'kanji',
            front: '水',
            meaning: 'вода',
          })}
          onClose={onClose}
        />
      </KanjiStudyProvider>,
    )

    fireEvent.click(
      screen.getByRole('button', { name: 'kanjiForm.studyReading' }),
    )
    expect(launch).toHaveBeenLastCalledWith('水', 'reading')
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.click(
      screen.getByRole('button', { name: 'kanjiForm.studyWriting' }),
    )
    expect(launch).toHaveBeenLastCalledWith('水', 'writing')
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('делает иконки слов с кандзи неактивными без слов или запуска', () => {
    store.data.cards = [
      makeCard({
        id: 'word-suspended',
        deckId: 'deck-1',
        template: 'word',
        front: '水曜',
        kanjiForm: '水曜',
        suspended: true,
      }),
    ]
    const view = render(
      <KanjiStudyProvider value={() => true}>
        <CardPreview
          card={makeCard({
            id: 'kanji-water',
            deckId: 'deck-1',
            template: 'kanji',
            front: '水',
          })}
          onClose={() => {}}
        />
      </KanjiStudyProvider>,
    )
    expect(
      (
        screen.getByRole('button', {
          name: 'kanjiForm.studyReading',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
    view.unmount()

    store.data.cards = [
      makeCard({
        id: 'word-wednesday',
        deckId: 'deck-1',
        template: 'word',
        front: '水曜',
        kanjiForm: '水曜',
      }),
    ]
    render(
      <CardPreview
        card={makeCard({
          id: 'kanji-water',
          deckId: 'deck-1',
          template: 'kanji',
          front: '水',
        })}
        onClose={() => {}}
      />,
    )
    expect(
      (
        screen.getByRole('button', {
          name: 'kanjiForm.studyWriting',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
  })

  it('показывает карточки кандзи для слова', () => {
    store.data.cards = [
      makeCard({
        id: 'kanji-water',
        deckId: 'deck-1',
        template: 'kanji',
        front: '水',
        meaning: 'вода',
      }),
    ]

    render(
      <CardPreview
        card={makeCard({
          id: 'word-water',
          deckId: 'deck-1',
          template: 'word',
          front: '水',
          reading: 'mizu',
          meaning: 'вода',
        })}
        onClose={() => {}}
      />,
    )

    expect(screen.getByText('kanjiLinks.title')).toBeTruthy()
    expect(document.querySelector('.word-kanji--missing')).toBeNull()

    fireEvent.click(document.querySelector('.word-kanji') as Element)
    expect(screen.getAllByRole('dialog')).toHaveLength(2)
  })

  it('предлагает создать карточку для кандзи без карточки', () => {
    render(
      <CardPreview
        card={makeCard({
          id: 'word-water',
          deckId: 'deck-1',
          template: 'word',
          front: '水',
          reading: 'mizu',
          meaning: 'вода',
        })}
        onClose={() => {}}
      />,
    )

    expect(screen.getByText('kanjiLinks.create')).toBeTruthy()

    fireEvent.click(screen.getByText('kanjiLinks.create'))
    const dialogs = screen.getAllByRole('dialog')
    expect(dialogs).toHaveLength(2)

    const nested = dialogs[1]
    expect(
      (within(nested).getByLabelText('kanjiForm.kanji') as HTMLInputElement)
        .value,
    ).toBe('水')
    expect(within(nested).getByLabelText('cardForm.deck').textContent).toContain(
      'cardForm.deckPlaceholder',
    )
  })

  it('показывает фуригану у карточки кандзи и включает её по кнопке', () => {
    store.data.settings.furigana = 'always'
    const card = makeCard({
      front: '水',
      template: 'kanji',
      reading: '',
      readings: [{ id: 'r1', kana: 'みず', transcription: 'mizu' }],
    })

    const view = render(<CardPreview card={card} onClose={() => {}} />)
    expect(containerRuby()).toMatchObject({
      text: '水',
      reading: 'みず',
    })
    view.unmount()

    store.data.settings.furigana = 'button'
    render(<CardPreview card={card} onClose={() => {}} />)
    expect(containerRuby()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'furigana.toggle' }))
    expect(containerRuby()).toMatchObject({ text: '水', reading: 'みず' })
  })

  it('в режиме «только неизученные» скрывает чтение изученного кандзи', () => {
    store.data.settings.furigana = 'always'
    store.data.settings.furiganaUnknownOnly = true
    store.data.cards = [
      makeCard({
        id: 'kanji-food',
        deckId: 'deck-1',
        template: 'kanji',
        front: '食',
        srs: makeSrs({
          introduced: true,
          due: Date.now() + 86_400_000,
          interval: 10,
          lastRating: 'easy',
        }),
      }),
    ]
    const card = makeCard({
      id: 'word-food',
      deckId: 'deck-1',
      template: 'word',
      front: '食べ物',
      kanaForm: 'たべもの',
      reading: 'tabemono',
      meaning: 'еда',
    })

    render(<CardPreview card={card} onClose={() => {}} />)

    const rubies = [...document.querySelectorAll('.furigana')]
    expect(rubies.map((ruby) => ruby.textContent)).toEqual(['食', '物'])
    expect(rubies.map((ruby) => ruby.classList.contains('is-hidden'))).toEqual([
      true,
      false,
    ])
  })

  it('показывает многострочную карточку-фразу и её контекст', () => {
    const card = makeCard({
      id: 'phrase-1',
      deckId: 'deck-1',
      template: 'phrase',
      front: 'お疲れ様です',
      reading: 'otsukaresama desu',
      meaning: 'Спасибо за работу',
      literal: 'Вы, должно быть, устали',
      situation: 'Когда коллега уходит домой',
      expectedResponse: 'こちらこそ',
      politeness: 'polite',
    })

    render(<CardPreview card={card} onClose={() => {}} />)

    const front = document.querySelector('.phrase-card-front')
    expect(front?.textContent).toBe('お疲れ様です')
    expect(screen.getByText('phraseForm.literal')).toBeTruthy()
    expect(screen.getByText('Вы, должно быть, устали')).toBeTruthy()
    expect(screen.getByText('phraseForm.politeness')).toBeTruthy()
    expect(screen.getByText('phraseForm.politenessPolite')).toBeTruthy()
    expect(screen.getByText('Когда коллега уходит домой')).toBeTruthy()
    expect(screen.getByText('こちらこそ')).toBeTruthy()
  })

  it(
    'показывает разбор фразы и открывает карточку слова',
    async () => {
      store.data.cards = [
        makeCard({
          id: 'otsukaresama',
          deckId: 'deck-1',
          template: 'word',
          front: 'お疲れ様',
          kanaForm: 'おつかれさま',
          reading: 'otsukaresama',
          meaning: 'Спасибо за работу',
        }),
      ]
      const phrase = makeCard({
        id: 'phrase-1',
        deckId: 'deck-1',
        template: 'phrase',
        front: 'お疲れ様です',
        reading: 'otsukaresama desu',
        meaning: 'Спасибо за работу',
      })

      render(<CardPreview card={phrase} onClose={() => {}} />)

      await waitFor(
        () => {
          const surfaces = Array.from(
            document.querySelectorAll('.phrase-breakdown-surface'),
          ).map((item) => item.textContent)
          expect(surfaces).toEqual(['お疲れ様', 'です'])
        },
        { timeout: 10000 },
      )

      fireEvent.click(
        document.querySelector('.phrase-breakdown-item') as HTMLElement,
      )
      expect(screen.getAllByRole('dialog')).toHaveLength(2)
    },
    15000,
  )

  it('не открывает саму карточку фразы из её разбора', async () => {
    const phrase = makeCard({
      id: 'phrase-please',
      deckId: 'deck-1',
      template: 'phrase',
      front: 'お願いします',
      reading: 'onegaishimasu',
      meaning: 'пожалуйста',
    })
    store.data.cards = [phrase]

    render(<CardPreview card={phrase} onClose={() => {}} />)

    await waitFor(
      () => {
        const surfaces = Array.from(
          document.querySelectorAll('.phrase-breakdown-surface'),
        ).map((item) => item.textContent)
        expect(surfaces).toEqual(['お願いします'])
      },
      { timeout: 10000 },
    )

    expect(
      document.querySelector(
        '.phrase-breakdown-item:not(.phrase-breakdown-item--missing):not(.phrase-breakdown-item--static)',
      ),
    ).toBeNull()
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
  }, 15000)

  it('ставит кандзи выше форм прилагательного', () => {
    store.data.cards = [
      makeCard({
        id: 'kanji-water',
        deckId: 'deck-1',
        template: 'kanji',
        front: '水',
        meaning: 'вода',
      }),
    ]

    render(
      <CardPreview
        card={makeCard({
          id: 'adj-watery',
          deckId: 'deck-1',
          template: 'adjective',
          front: '水っぽい',
          reading: 'mizuppoi',
          meaning: 'водянистый',
        })}
        onClose={() => {}}
      />,
    )

    const text = document.querySelector('.modal-side')?.textContent ?? ''
    expect(text.indexOf('kanjiLinks.title')).toBeGreaterThanOrEqual(0)
    expect(text.indexOf('kanjiLinks.title')).toBeLessThan(
      text.indexOf('adjectiveForm.title'),
    )
  })
})
