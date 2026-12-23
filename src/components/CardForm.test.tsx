// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { CardForm } from './CardForm'
import { KanjiStudyProvider } from '../lib/study-launch'
import { toCyrillic } from '../lib/cyrillic'
import { makeCard, makeDeck } from '../test/factories'
import type { Card, Deck } from '../types'

const {
  store,
  findBaseFormCandidates,
  detectTemplateCheck,
  lookupDictionaryReadings,
  lookupWordIdentity,
  lookupWordBase,
  readingForWordBase,
} = vi.hoisted(() => ({
  store: {
    data: {
      decks: [] as Deck[],
      cards: [] as Card[],
      settings: { defaultTranscription: 'romaji', duplicateAction: 'ask' },
    },
    update: vi.fn(),
    trackWork: vi.fn(),
  },
  findBaseFormCandidates: vi.fn(),
  detectTemplateCheck: vi.fn(),
  lookupDictionaryReadings: vi.fn(),
  lookupWordIdentity: vi.fn(),
  lookupWordBase: vi.fn(),
  readingForWordBase: vi.fn(),
}))

vi.mock('../lib/analysis', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/analysis')>()
  return {
    ...actual,
    findBaseFormCandidates,
    detectTemplateCheck,
    lookupDictionaryReadings,
    lookupWordIdentity,
    lookupWordBase,
    readingForWordBase,
  }
})

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('./FitText', () => ({
  FitText: () => null,
}))

beforeEach(() => {
  findBaseFormCandidates.mockReset()
  findBaseFormCandidates.mockResolvedValue([])
  detectTemplateCheck.mockReset()
  detectTemplateCheck.mockResolvedValue({ status: 'ok', exact: false })
  lookupDictionaryReadings.mockReset()
  lookupDictionaryReadings.mockResolvedValue([])
  lookupWordIdentity.mockReset()
  lookupWordIdentity.mockResolvedValue(null)
  lookupWordBase.mockReset()
  lookupWordBase.mockResolvedValue(null)
  readingForWordBase.mockReset()
  readingForWordBase.mockResolvedValue('')
  store.data.cards = []
  store.data.decks = []
  store.data.settings.defaultTranscription = 'romaji'
  store.data.settings.duplicateAction = 'ask'
})

afterEach(() => {
  cleanup()
  store.update.mockClear()
})

const waitForForms = async () => {
  await waitFor(() => {
    expect(
      document.querySelector('#verb-class, #adjective-class'),
    ).toBeTruthy()
  })
}

describe('CardForm', () => {
  it('определяет тип чтения кандзи по индексу', async () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        initialFront="立"
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getAllByLabelText('kanjiForm.readingKanaAria')[0], {
      target: { value: 'りゅう' },
    })

    await waitFor(() => {
      expect(
        screen.getAllByLabelText('kanjiForm.readingTypeAria')[0].textContent,
      ).toBe('kanjiForm.readingTypeOn')
    })
  })

  it('подставляет чтения кандзи из KANJIDIC2 в новую карточку', async () => {
    render(
      <CardForm deckId="deck-1" initialTemplate="kanji" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('kanjiForm.kanji'), {
      target: { value: '願' },
    })

    await waitFor(() => {
      expect(
        screen
          .getAllByLabelText('kanjiForm.readingKanaAria')
          .map((item) => (item as HTMLInputElement).value),
      ).toEqual(['がん', 'ねがう', 'ねがい'])
    })
    expect(
      screen
        .getAllByLabelText('kanjiForm.readingTypeAria')
        .map((item) => item.textContent),
    ).toEqual([
      'kanjiForm.readingTypeOn',
      'kanjiForm.readingTypeKun',
      'kanjiForm.readingTypeKun',
    ])

    fireEvent.change(screen.getByLabelText('kanjiForm.meaning'), {
      target: { value: 'желание' },
    })
    fireEvent.click(screen.getByText('kanjiForm.add'))

    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: Card[]
    }
    expect(update(store.data).cards[0].readings).toMatchObject([
      { kana: 'がん', transcription: 'gan', type: 'on' },
      { kana: 'ねがう', transcription: 'negau', type: 'kun' },
      { kana: 'ねがい', transcription: 'negai', type: 'kun' },
    ])
  })

  it('не перезаписывает чтения, переданные при создании из текста', () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        initialFront="願"
        initialReadings={[
          { id: 'r1', kana: 'がん', transcription: 'gan', type: 'on' },
        ]}
        onClose={() => {}}
      />,
    )

    expect(
      screen
        .getAllByLabelText('kanjiForm.readingKanaAria')
        .map((item) => (item as HTMLInputElement).value),
    ).toEqual(['がん'])
  })

  it('обновляет автоматические чтения при смене кандзи и не трогает ручные', async () => {
    render(
      <CardForm deckId="deck-1" initialTemplate="kanji" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('kanjiForm.kanji'), {
      target: { value: '願' },
    })
    await waitFor(() => {
      expect(screen.getAllByLabelText('kanjiForm.readingKanaAria')).toHaveLength(
        3,
      )
    })

    fireEvent.change(screen.getByLabelText('kanjiForm.kanji'), {
      target: { value: '水' },
    })
    await waitFor(() => {
      expect(
        screen
          .getAllByLabelText('kanjiForm.readingKanaAria')
          .map((item) => (item as HTMLInputElement).value),
      ).toEqual(['すい', 'みず'])
    })

    fireEvent.change(screen.getAllByLabelText('kanjiForm.readingKanaAria')[0], {
      target: { value: 'かん' },
    })
    fireEvent.change(screen.getByLabelText('kanjiForm.kanji'), {
      target: { value: '願' },
    })
    await waitFor(() => {
      expect(
        screen
          .getAllByLabelText('kanjiForm.readingKanaAria')
          .map((item) => (item as HTMLInputElement).value),
      ).toEqual(['かん', 'みず'])
    })
  })

  it('предупреждает о неизвестном чтении после потери фокуса', async () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        initialFront="立"
        onClose={() => {}}
      />,
    )

    const input = screen.getAllByLabelText('kanjiForm.readingKanaAria')[0]
    fireEvent.change(input, { target: { value: 'ぬぬ' } })
    fireEvent.blur(input)

    await waitFor(() => {
      expect(screen.getByText('kanjiForm.readingUnknown')).toBeTruthy()
    })

    fireEvent.change(input, { target: { value: 'りつ' } })
    await waitFor(() => {
      expect(screen.queryByText('kanjiForm.readingUnknown')).toBeNull()
    })
    fireEvent.blur(input)
    expect(screen.queryByText('kanjiForm.readingUnknown')).toBeNull()
  })

  it('проверяет чтение при смене типа', async () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        initialFront="立"
        onClose={() => {}}
      />,
    )

    const input = screen.getAllByLabelText('kanjiForm.readingKanaAria')[0]
    fireEvent.change(input, { target: { value: 'ぬぬ' } })
    fireEvent.click(screen.getAllByLabelText('kanjiForm.readingTypeAria')[0])
    fireEvent.click(
      screen.getByRole('option', { name: 'kanjiForm.readingTypeOn' }),
    )

    await waitFor(() => {
      expect(screen.getByText('kanjiForm.readingUnknown')).toBeTruthy()
    })
  })

  it('проверяет существующее чтение при смене типа', async () => {
    const card = makeCard({
      id: 'kanji-1',
      deckId: 'deck-1',
      template: 'kanji',
      front: '立',
      readings: [{ id: 'r1', kana: 'ぬぬ', transcription: 'nunu' }],
    })
    store.data.cards = [card]

    render(<CardForm deckId="deck-1" card={card} onClose={() => {}} />)

    expect(screen.getAllByLabelText('kanjiForm.readingKanaAria')).toHaveLength(1)
    fireEvent.click(screen.getAllByLabelText('kanjiForm.readingTypeAria')[0])
    fireEvent.click(
      screen.getByRole('option', { name: 'kanjiForm.readingTypeKun' }),
    )

    await waitFor(() => {
      expect(screen.getByText('kanjiForm.readingUnknown')).toBeTruthy()
    })
  })

  it('не сохраняет карточку системной колоды', async () => {
    const system = makeDeck({
      id: 'system',
      builtin: true,
      system: true,
      defaultTemplate: 'kana',
    })
    const card = makeCard({
      id: 'kana-1',
      deckId: 'system',
      template: 'kana',
      front: 'あ',
    })
    store.data.decks = [system]
    store.data.cards = [card]

    render(<CardForm deckId="system" card={card} onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }))

    await waitFor(() => {
      expect(screen.getByText('cardForm.protectedDeck')).toBeTruthy()
    })
    expect(store.update).not.toHaveBeenCalled()
  })

  it('помечает обязательное поле и не подписывает остальные «необязательно»', () => {
    render(<CardForm deckId="deck-1" onClose={() => {}} />)

    const dialog = screen.getByRole('dialog')
    const required = dialog.querySelectorAll('.field.is-required')

    expect(required.length).toBe(1)
    expect(dialog.querySelector('.field.is-required input')?.id).toBe('card-front')
    expect(dialog.textContent).not.toContain('common.optional')
  })

  it('не показывает пояснение под тегами', () => {
    render(<CardForm deckId="deck-1" onClose={() => {}} />)

    expect(screen.getByRole('dialog').textContent).not.toContain('cardForm.tagsHint')
  })

  it('не показывает поля JLPT и частоты', () => {
    render(<CardForm deckId="deck-1" onClose={() => {}} />)

    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelector('#card-jlpt')).toBeNull()
    expect(dialog.querySelector('#card-frequency')).toBeNull()
  })

  it('показывает выбранный шаблон и его поля', () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        onClose={() => {}}
      />,
    )

    expect(screen.getByLabelText('cardForm.template')).toBeTruthy()
    expect(screen.getByText('kanjiForm.readings')).toBeTruthy()
    expect(
      document.querySelector('#card-front')?.classList.contains('jp-input'),
    ).toBe(true)
  })

  it('переносит чтения и слова с кандзи в правую панель', () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        onClose={() => {}}
      />,
    )

    const side = document.querySelector('.modal-side')
    const form = document.querySelector('#card-form')
    expect(side?.textContent).toContain('kanjiForm.readings')
    expect(side?.textContent).toContain('kanjiForm.words')
    expect(side?.textContent).toContain('kanjiForm.noKanji')
    expect(form?.textContent).not.toContain('kanjiForm.readings')
    expect(form?.textContent).not.toContain('kanjiForm.words')

    const readingRow = document.querySelector('.kanji-row')
    expect(readingRow?.querySelector('.kana-input--compact')).toBeTruthy()
    expect(readingRow?.querySelector('.kana-signs')).toBeNull()
    expect(readingRow?.querySelectorAll('input')).toHaveLength(1)

    const trigger = readingRow?.querySelector('.kana-signs-trigger')
    expect(trigger).toBeTruthy()
    fireEvent.click(trigger as Element)
    expect(readingRow?.querySelector('.kana-signs')).toBeTruthy()
  })

  it('делает поле кандзи квадратным', () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        onClose={() => {}}
      />,
    )

    expect(
      document.querySelector('#card-front')?.classList.contains('kanji-input'),
    ).toBe(true)
  })

  it('показывает слова, в которых встречается кандзи', () => {
    store.data.cards = [
      makeCard({
        id: 'word-water',
        deckId: 'deck-1',
        front: '水',
        template: 'word',
        reading: 'mizu',
        meaning: 'вода',
      }),
      makeCard({
        id: 'word-wednesday',
        deckId: 'deck-1',
        front: '水曜',
        template: 'word',
        reading: 'suiyou',
        meaning: 'среда',
      }),
      makeCard({
        id: 'verb-bathe',
        deckId: 'deck-1',
        front: '水浴びる',
        template: 'verb',
        reading: 'mizuabiru',
        meaning: 'обливаться',
      }),
      makeCard({
        id: 'adj-watery',
        deckId: 'deck-1',
        front: '水っぽい',
        template: 'adjective',
        reading: 'mizuppoi',
        meaning: 'водянистый',
      }),
      makeCard({
        id: 'kanji-water',
        deckId: 'deck-1',
        front: '水',
        template: 'kanji',
      }),
      makeCard({
        id: 'word-fire',
        deckId: 'deck-1',
        front: '火',
        template: 'word',
        meaning: 'огонь',
      }),
    ]

    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        initialFront="水"
        onClose={() => {}}
      />,
    )

    const fronts = [...document.querySelectorAll('.kanji-word-front')].map(
      (item) => item.textContent,
    )
    expect(fronts).toEqual(
      expect.arrayContaining(['水', '水曜', '水浴びる', '水っぽい']),
    )
    expect(fronts).not.toContain('火')
  })

  it('запускает сессию чтения и письма из слов с кандзи', () => {
    store.data.cards = [
      makeCard({
        id: 'word-wednesday',
        deckId: 'deck-1',
        front: '水曜',
        template: 'word',
        meaning: 'среда',
      }),
    ]
    const launch = vi.fn(() => true)
    const onClose = vi.fn()

    render(
      <KanjiStudyProvider value={launch}>
        <CardForm
          deckId="deck-1"
          initialTemplate="kanji"
          initialFront="水"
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

  it('не показывает запуск сессии без слов с кандзи и блокирует при приостановленных', () => {
    store.data.cards = []
    const view = render(
      <KanjiStudyProvider value={() => true}>
        <CardForm
          deckId="deck-1"
          initialTemplate="kanji"
          initialFront="水"
          onClose={() => {}}
        />
      </KanjiStudyProvider>,
    )
    expect(
      screen.queryByRole('button', { name: 'kanjiForm.studyReading' }),
    ).toBeNull()

    view.unmount()
    store.data.cards = [
      makeCard({
        id: 'word-suspended',
        deckId: 'deck-1',
        front: '水曜',
        template: 'word',
        suspended: true,
      }),
    ]
    render(
      <KanjiStudyProvider value={() => true}>
        <CardForm
          deckId="deck-1"
          initialTemplate="kanji"
          initialFront="水"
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
  })

  it('открывает карточку слова из списка', () => {
    store.data.cards = [
      makeCard({
        id: 'word-wednesday',
        deckId: 'deck-1',
        front: '水曜',
        template: 'word',
        reading: 'suiyou',
        meaning: 'среда',
      }),
    ]

    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        initialFront="水"
        onClose={() => {}}
      />,
    )

    fireEvent.click(document.querySelector('.kanji-word') as Element)

    expect(screen.getByText('browser.previewTitle')).toBeTruthy()
    expect(screen.getAllByRole('dialog')).toHaveLength(2)
  })

  it('добавляет слово через форму с выбором колоды', async () => {
    store.data.decks = [makeDeck({ id: 'words', name: 'Слова' })]

    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        initialFront="水"
        onClose={() => {}}
      />,
    )

    fireEvent.click(screen.getByText('kanjiForm.addWord'))

    const dialogs = screen.getAllByRole('dialog')
    expect(dialogs).toHaveLength(2)
    const nested = dialogs[1]

    expect(within(nested).getByLabelText('cardForm.deck')).toBeTruthy()
    expect(
      (within(nested).getByLabelText('cardForm.kanjiForm') as HTMLInputElement)
        .value,
    ).toBe('水')

    fireEvent.change(within(nested).getByLabelText('cardForm.meaning'), {
      target: { value: 'слово' },
    })
    fireEvent.click(within(nested).getByText('cardForm.add'))

    expect(within(nested).getByText('cardForm.deckError')).toBeTruthy()
    expect(store.update).not.toHaveBeenCalled()

    fireEvent.click(within(nested).getByLabelText('cardForm.deck'))
    fireEvent.click(screen.getByText('Слова'))

    fireEvent.change(within(nested).getByLabelText('cardForm.front'), {
      target: { value: '火' },
    })
    fireEvent.change(within(nested).getByLabelText('cardForm.kanjiForm'), {
      target: { value: '火' },
    })
    fireEvent.click(within(nested).getByText('cardForm.add'))

    await waitFor(() => {
      expect(within(nested).getByText('cardForm.requireContain')).toBeTruthy()
    })
    expect(store.update).not.toHaveBeenCalled()
  })

  it('показывает карточку кандзи для слова', () => {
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
      <CardForm
        deckId="deck-1"
        initialTemplate="word"
        initialFront="水"
        onClose={() => {}}
      />,
    )

    const side = document.querySelector('.modal-side')
    expect(side?.textContent).toContain('kanjiLinks.title')
    expect(document.querySelector('.word-kanji--missing')).toBeNull()

    fireEvent.click(document.querySelector('.word-kanji') as Element)
    expect(screen.getByText('browser.previewTitle')).toBeTruthy()
    expect(screen.getAllByRole('dialog')).toHaveLength(2)
  })

  it('открывает форму кандзи для слова без карточки', () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="word"
        initialFront="水"
        onClose={() => {}}
      />,
    )

    expect(document.querySelector('.word-kanji--missing')).toBeTruthy()

    fireEvent.click(screen.getByText('kanjiLinks.create'))
    const dialogs = screen.getAllByRole('dialog')
    expect(dialogs).toHaveLength(2)

    const nested = dialogs[1]
    expect(
      (within(nested).getByLabelText('kanjiForm.kanji') as HTMLInputElement)
        .value,
    ).toBe('水')
  })

  it('создаёт карточку кандзи из слова только в выбранной колоде кандзи', async () => {
    store.data.decks = [
      makeDeck({ id: 'words', name: 'Слова', defaultTemplate: 'word' }),
      makeDeck({ id: 'verbs', name: 'Глаголы', defaultTemplate: 'verb' }),
      makeDeck({ id: 'kanji', name: 'Кандзи', defaultTemplate: 'kanji' }),
    ]

    render(
      <CardForm
        deckId="words"
        initialTemplate="word"
        initialFront="水"
        onClose={() => {}}
      />,
    )

    fireEvent.click(screen.getByText('kanjiLinks.create'))
    const nested = screen.getAllByRole('dialog')[1]
    const deckTrigger = within(nested).getByLabelText('cardForm.deck')

    expect(deckTrigger.textContent).toContain('cardForm.deckPlaceholder')
    expect(
      deckTrigger.closest('.field')?.classList.contains('is-required'),
    ).toBe(true)
    const subtitle = nested.querySelector('.modal-head p')
    expect(subtitle).toBeTruthy()
    expect(subtitle?.textContent).toBe('\u00A0')

    fireEvent.change(within(nested).getByLabelText('kanjiForm.meaning'), {
      target: { value: 'вода' },
    })
    fireEvent.click(within(nested).getByText('kanjiForm.add'))
    expect(within(nested).getByText('cardForm.deckError')).toBeTruthy()
    expect(store.update).not.toHaveBeenCalled()

    fireEvent.click(deckTrigger)
    const options = [...document.querySelectorAll('[role="option"]')].map(
      (option) => option.textContent,
    )
    expect(options).toContain('Кандзи')
    expect(options).not.toContain('Слова')
    expect(options).not.toContain('Глаголы')

    fireEvent.click(screen.getByText('Кандзи'))
    expect(nested.querySelector('.modal-head p')?.textContent).toContain(
      'kanjiForm.subtitle',
    )
    fireEvent.click(within(nested).getByText('kanjiForm.add'))

    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: { template: string; front: string; deckId: string }[]
    }
    const next = update(store.data)
    expect(next.cards[0]).toMatchObject({
      template: 'kanji',
      front: '水',
      deckId: 'kanji',
    })
  })

  it('оставляет правую колонку открытой для слова без иероглифов', () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="word"
        initialFront="ひらがな"
        onClose={() => {}}
      />,
    )

    const side = document.querySelector('.modal-side')
    expect(side).toBeTruthy()
    expect(side?.textContent).toContain('kanjiLinks.noKanji')
    expect(document.querySelector('.word-kanji')).toBeNull()
  })

  it('показывает кандзи выше форм глагола', () => {
    store.data.cards = [
      makeCard({
        id: 'kanji-eat',
        deckId: 'deck-1',
        template: 'kanji',
        front: '食',
        meaning: 'еда',
      }),
    ]

    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="verb"
        initialFront="食べる"
        onClose={() => {}}
      />,
    )

    const text = document.querySelector('.modal-side')?.textContent ?? ''
    expect(text).toContain('kanjiLinks.title')
    expect(text.indexOf('kanjiLinks.title')).toBeLessThan(
      text.indexOf('verbForm.title'),
    )
  })

  it('отключает шаблон Кандзи, если слово не один иероглиф', () => {
    render(
      <CardForm deckId="deck-1" initialTemplate="word" onClose={() => {}} />,
    )

    const front = screen.getByLabelText('cardForm.front')
    const template = screen.getByLabelText('cardForm.template')

    fireEvent.change(front, { target: { value: '山' } })
    fireEvent.click(template)
    const enabled = [...document.querySelectorAll('[role="option"]')].find(
      (option) => option.textContent === 'kanji',
    )
    expect(enabled?.getAttribute('aria-disabled')).toBeNull()

    fireEvent.click(template)
    fireEvent.change(front, { target: { value: 'あ' } })
    fireEvent.click(template)
    const disabled = [...document.querySelectorAll('[role="option"]')].find(
      (option) => option.textContent === 'kanji',
    )
    expect(disabled?.getAttribute('aria-disabled')).toBe('true')
  })

  it('сохраняет шаблон новой карточки', async () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('kanjiForm.kanji'), {
      target: { value: '水' },
    })
    fireEvent.change(screen.getByLabelText('kanjiForm.meaning'), {
      target: { value: 'вода' },
    })
    fireEvent.click(screen.getByText('kanjiForm.add'))

    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: { template: string }[]
    }
    const next = update(store.data)
    expect(next.cards[0].template).toBe('kanji')
  })

  it('показывает окно дубликата для формы существующего слова', async () => {
    store.data.decks = [makeDeck({ id: 'deck-1' })]
    store.data.cards = [
      makeCard({
        id: 'food',
        deckId: 'deck-1',
        front: '食べる',
        template: 'verb',
        meaning: 'есть',
      }),
    ]
    lookupWordBase.mockResolvedValue({
      lemma: '食べる',
      entryId: 1,
      variantIds: [1],
      kinds: ['verb'],
      exact: true,
    })
    lookupWordIdentity.mockResolvedValue({
      lemma: '食べる',
      entryId: 1,
      variantIds: [1],
      kinds: ['verb'],
      exact: false,
      reading: 'たべる',
    })
    readingForWordBase.mockResolvedValue('たべる')

    render(
      <CardForm deckId="deck-1" initialTemplate="word" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '食べた' },
    })
    fireEvent.change(screen.getByLabelText('cardForm.meaning'), {
      target: { value: 'съел' },
    })
    fireEvent.click(screen.getByText('cardForm.add'))

    await waitFor(() => {
      expect(screen.getByText('duplicates.title')).toBeTruthy()
    })
    expect(store.update).not.toHaveBeenCalled()
  })

  it('учитывает запрет дубликатов при создании формы слова', async () => {
    store.data.decks = [makeDeck({ id: 'deck-1' })]
    store.data.cards = [
      makeCard({
        id: 'food',
        deckId: 'deck-1',
        front: '食べる',
        template: 'verb',
        meaning: 'есть',
      }),
    ]
    store.data.settings.duplicateAction = 'deny'
    lookupWordBase.mockResolvedValue({
      lemma: '食べる',
      entryId: 1,
      variantIds: [1],
      kinds: ['verb'],
      exact: true,
    })
    lookupWordIdentity.mockResolvedValue({
      lemma: '食べる',
      entryId: 1,
      variantIds: [1],
      kinds: ['verb'],
      exact: false,
      reading: 'たべる',
    })
    readingForWordBase.mockResolvedValue('たべる')

    render(
      <CardForm deckId="deck-1" initialTemplate="word" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '食べた' },
    })
    fireEvent.click(screen.getByText('cardForm.add'))

    await waitFor(() => {
      expect(screen.getByText('duplicates.denyTitle')).toBeTruthy()
    })
    expect(store.update).not.toHaveBeenCalled()
  })

  it('сохраняет карточку-фразу с контекстными полями', async () => {
    render(
      <CardForm deckId="deck-1" initialTemplate="phrase" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('phraseForm.front'), {
      target: { value: 'お疲れ様です' },
    })
    fireEvent.change(screen.getByLabelText('cardForm.reading'), {
      target: { value: 'otsukaresama desu' },
    })
    fireEvent.change(screen.getByLabelText('phraseForm.natural'), {
      target: { value: 'Спасибо за работу' },
    })
    fireEvent.change(screen.getByLabelText('phraseForm.literal'), {
      target: { value: 'Вы, должно быть, устали' },
    })
    fireEvent.change(screen.getByLabelText('phraseForm.situation'), {
      target: { value: 'Когда коллега уходит домой' },
    })
    fireEvent.change(screen.getByLabelText('phraseForm.expectedResponse'), {
      target: { value: 'こちらこそ' },
    })
    fireEvent.change(screen.getByLabelText('cardForm.note'), {
      target: { value: 'Формула вежливости' },
    })
    fireEvent.click(screen.getByText('cardForm.add'))

    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: Card[]
    }
    const created = update(store.data).cards[0]
    expect(created).toMatchObject({
      template: 'phrase',
      front: 'お疲れ様です',
      reading: 'otsukaresama desu',
      meaning: 'Спасибо за работу',
      literal: 'Вы, должно быть, устали',
      situation: 'Когда коллега уходит домой',
      expectedResponse: 'こちらこそ',
      politeness: 'neutral',
      note: 'Формула вежливости',
    })
    expect(created.kanaForm).toBeUndefined()
    expect(created.kanjiForm).toBeUndefined()
  })

  it(
    'не подставляет чтение фразы само и применяет его только по выбору',
    async () => {
      render(
        <CardForm deckId="deck-1" initialTemplate="phrase" onClose={() => {}} />,
      )

      fireEvent.change(screen.getByLabelText('phraseForm.front'), {
        target: { value: 'お疲れ様です' },
      })

      await waitFor(
        () => {
          expect(document.querySelector('.reading-hint-trigger')).toBeTruthy()
        },
        { timeout: 10000 },
      )
      expect(
        (screen.getByLabelText('cardForm.reading') as HTMLInputElement).value,
      ).toBe('')

      fireEvent.click(
        document.querySelector('.reading-hint-trigger') as HTMLElement,
      )
      expect(screen.getByText('おつかれさま です')).toBeTruthy()
      fireEvent.click(
        document.querySelector('.reading-hint-option') as HTMLElement,
      )
      expect(
        (screen.getByLabelText('phraseForm.front') as HTMLInputElement).value,
      ).toBe('お疲れ様です')
      expect(
        (screen.getByLabelText('cardForm.reading') as HTMLInputElement).value,
      ).toBe('otsukaresama desu')
    },
    15000,
  )

  it(
    'показывает разбор фразы и создаёт карточку слова из правой панели',
    async () => {
      render(
        <CardForm deckId="deck-1" initialTemplate="phrase" onClose={() => {}} />,
      )

      fireEvent.change(screen.getByLabelText('phraseForm.front'), {
        target: { value: 'コーヒーを飲みます' },
      })

      await waitFor(
        () => {
          const surfaces = Array.from(
            document.querySelectorAll('.phrase-breakdown-surface'),
          ).map((item) => item.textContent)
          expect(surfaces).toEqual(['コーヒー', '飲みます'])
        },
        { timeout: 10000 },
      )
      expect(document.querySelector('.phrase-breakdown-panel')?.textContent)
        .not.toContain('を')

      const drink = Array.from(
        document.querySelectorAll('.phrase-breakdown-item'),
      ).find((item) => item.textContent?.includes('飲みます')) as HTMLElement
      fireEvent.click(drink)

      const dialogs = screen.getAllByRole('dialog')
      expect(dialogs).toHaveLength(2)
      const nested = dialogs[1]
      expect(
        (within(nested).getByLabelText('cardForm.kanjiForm') as HTMLInputElement)
          .value,
      ).toBe('飲む')
      expect(
        (within(nested).getByLabelText('cardForm.front') as HTMLInputElement)
          .value,
      ).toBe('のむ')
      expect(
        (within(nested).getByLabelText('cardForm.reading') as HTMLInputElement)
          .value,
      ).toBe('nomu')
    },
    15000,
  )

  it(
    'показывает разбор слов для многословного слова',
    async () => {
      render(
        <CardForm deckId="deck-1" initialTemplate="word" onClose={() => {}} />,
      )

      fireEvent.change(screen.getByLabelText('cardForm.kanjiForm'), {
        target: { value: 'お疲れ様です' },
      })

      await waitFor(
        () => {
          const surfaces = Array.from(
            document.querySelectorAll('.phrase-breakdown-surface'),
          ).map((item) => item.textContent)
          expect(surfaces).toEqual(['お疲れ様', 'です'])
        },
        { timeout: 10000 },
      )
    },
    15000,
  )

  it('редактирует карточку-фразу', async () => {
    const card = makeCard({
      id: 'phrase-1',
      deckId: 'deck-1',
      template: 'phrase',
      front: 'お疲れ様です',
      reading: 'otsukaresama desu',
      meaning: 'Спасибо за работу',
      literal: 'Вы, должно быть, устали',
      situation: 'Когда коллега уходит',
      expectedResponse: 'お疲れ様です',
      politeness: 'polite',
    })
    store.data.decks = [makeDeck({ id: 'deck-1' })]
    store.data.cards = [card]

    render(
      <CardForm deckId="deck-1" card={card} onClose={() => {}} />,
    )

    expect(
      (screen.getByLabelText('phraseForm.front') as HTMLInputElement).value,
    ).toBe('お疲れ様です')
    expect(
      (screen.getByLabelText('phraseForm.literal') as HTMLInputElement).value,
    ).toBe('Вы, должно быть, устали')
    expect(
      screen.getByLabelText('phraseForm.politeness').textContent,
    ).toContain('phraseForm.politenessPolite')

    fireEvent.change(screen.getByLabelText('phraseForm.literal'), {
      target: { value: 'Буквально: вы устали' },
    })
    fireEvent.click(screen.getByText('common.save'))

    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: Card[]
    }
    expect(update(store.data).cards[0]).toMatchObject({
      literal: 'Буквально: вы устали',
      politeness: 'polite',
    })
  })

  it('сохраняет кану и написание кандзи в одной карточке', async () => {
    render(
      <CardForm deckId="deck-1" initialTemplate="word" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: 'びょうき' },
    })
    fireEvent.change(screen.getByLabelText('cardForm.kanjiForm'), {
      target: { value: '病気' },
    })
    fireEvent.change(screen.getByLabelText('cardForm.meaning'), {
      target: { value: 'болезнь' },
    })
    fireEvent.click(screen.getByText('cardForm.add'))

    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: {
        template: string
        front: string
        kanaForm?: string
        kanjiForm?: string
      }[]
    }
    const created = update(store.data).cards[0]
    expect(created).toMatchObject({
      template: 'word',
      front: '病気',
      kanaForm: 'びょうき',
      kanjiForm: '病気',
    })
  })

  it('генерирует и сохраняет формы глагола', async () => {
    render(
      <CardForm deckId="deck-1" initialTemplate="verb" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '行く' },
    })
    fireEvent.blur(screen.getByLabelText('cardForm.front'))
    await waitForForms()

    fireEvent.change(screen.getByLabelText('cardForm.meaning'), {
      target: { value: 'идти' },
    })

    expect((screen.getByLabelText('verbForm.te') as HTMLInputElement).value).toBe(
      '行って',
    )
    expect((screen.getByLabelText('verbForm.ta') as HTMLInputElement).value).toBe(
      '行った',
    )

    fireEvent.change(screen.getByLabelText('verbForm.te'), {
      target: { value: '行って（вручную）' },
    })
    fireEvent.click(screen.getByText('cardForm.add'))

    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: {
        template: string
        verbClass: string
        verbForms: Record<string, string>
      }[]
    }
    const next = update(store.data)
    expect(next.cards[0]).toMatchObject({
      template: 'verb',
      verbClass: 'godan',
      verbForms: { te: '行って（вручную）' },
    })
  })

  it('предлагает базовую форму и сохраняет исходную форму', async () => {
    findBaseFormCandidates.mockResolvedValue([
      { base: '食べる', reading: 'タベル', pos: '動詞' },
    ])
    render(
      <CardForm deckId="deck-1" initialTemplate="verb" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '食べさせられた' },
    })
    fireEvent.blur(screen.getByLabelText('cardForm.front'))

    await waitFor(() => {
      expect(screen.getByText('cardForm.baseSuggestionVerb')).toBeTruthy()
    })
    expect(
      (screen.getByLabelText('cardForm.front') as HTMLInputElement).value,
    ).toBe('食べさせられた')
    expect(document.querySelector('#verb-class')).toBeNull()
    expect(document.querySelector('.modal-side .base-suggestion')).toBeTruthy()
    expect(document.querySelector('#card-form .base-suggestion')).toBeNull()

    fireEvent.click(screen.getByText('cardForm.baseUse'))

    await waitFor(() => {
      expect(
        (screen.getByLabelText('cardForm.front') as HTMLInputElement).value,
      ).toBe('食べる')
    })
    expect(document.querySelector('#verb-form-dictionary')).toBeNull()
    expect(document.querySelector('.forms-observed-item')?.textContent).toContain(
      '食べさせられた',
    )

    fireEvent.change(screen.getByLabelText('cardForm.meaning'), {
      target: { value: 'съесть' },
    })
    fireEvent.click(screen.getByText('cardForm.add'))

    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: { observedForms?: string[] }[]
    }
    expect(update(store.data).cards[0].observedForms).toContain('食べさせられた')
  })

  it('не меняет слово без согласия', async () => {
    findBaseFormCandidates.mockResolvedValue([
      { base: 'いただく', reading: 'イタダク', pos: '動詞' },
    ])
    render(
      <CardForm deckId="deck-1" initialTemplate="verb" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: 'いただきます' },
    })
    fireEvent.blur(screen.getByLabelText('cardForm.front'))

    await waitFor(() => {
      expect(screen.getByText('cardForm.baseSuggestionVerb')).toBeTruthy()
    })
    fireEvent.click(screen.getByText('cardForm.baseKeep'))

    expect(
      (screen.getByLabelText('cardForm.front') as HTMLInputElement).value,
    ).toBe('いただきます')
    expect(screen.queryByText('cardForm.baseSuggestionVerb')).toBeNull()
    await waitForForms()

    expect(
      (screen.getByLabelText('verbForm.dictionary') as HTMLInputElement).value,
    ).toBe('いただく')
    expect(
      (screen.getByLabelText('verbForm.masu') as HTMLInputElement).value,
    ).toBe('いただきます')
    expect(
      (screen.getByLabelText('cardForm.meaning') as HTMLInputElement).value,
    ).toBe('(verbForm.masu)')
  })

  it('проверяет форму только после окончания ввода', async () => {
    render(
      <CardForm deckId="deck-1" initialTemplate="verb" onClose={() => {}} />,
    )

    const front = screen.getByLabelText('cardForm.front')
    fireEvent.change(front, { target: { value: 'いただ' } })

    expect(findBaseFormCandidates).not.toHaveBeenCalled()
    expect(document.querySelector('#verb-class')).toBeNull()

    fireEvent.blur(front)

    await waitFor(() => {
      expect(findBaseFormCandidates).toHaveBeenCalledWith('いただ', 'verb')
    })
    await waitForForms()
  })

  it('предлагает сменить шаблон, если слово не подходит', async () => {
    detectTemplateCheck.mockResolvedValue({
      status: 'mismatch',
      kind: 'adverb',
      kinds: ['adverb'],
      suggested: 'kana',
    })
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="adjective"
        onClose={() => {}}
      />,
    )

    const front = screen.getByLabelText('cardForm.front')
    fireEvent.change(front, { target: { value: 'きちっと' } })
    fireEvent.blur(front)

    await waitFor(() => {
      expect(screen.getByText('cardForm.templateMismatch')).toBeTruthy()
    })
    expect(screen.getByText('cardForm.templateMismatchBody')).toBeTruthy()
    expect(document.querySelector('#adjective-class')).toBeNull()
    expect(findBaseFormCandidates).not.toHaveBeenCalled()

    fireEvent.click(screen.getByText('cardForm.templateMismatchAction'))

    expect(document.querySelector('.modal-side')).toBeTruthy()
    expect(
      document.querySelector('.modal')?.classList.contains('modal-split'),
    ).toBe(true)
    expect(
      document.querySelector('#card-template .select-value')?.textContent,
    ).toBe('kana')
  })

  it('прячет формы при открытии карточки с чужим шаблоном', async () => {
    detectTemplateCheck.mockResolvedValue({
      status: 'mismatch',
      kind: 'adverb',
      kinds: ['adverb'],
      suggested: 'kana',
    })
    const card = makeCard({
      front: 'きちっと',
      template: 'adjective',
      adjectiveClass: 'na',
    })

    render(<CardForm deckId="deck-1" card={card} onClose={() => {}} />)

    await waitFor(() => {
      expect(screen.getByText('cardForm.templateMismatch')).toBeTruthy()
    })
    expect(document.querySelector('#adjective-class')).toBeNull()
  })

  it('не сохраняет формы, если слово не подходит к шаблону', async () => {
    detectTemplateCheck.mockResolvedValue({
      status: 'mismatch',
      kind: 'adverb',
      kinds: ['adverb'],
      suggested: 'kana',
    })
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="adjective"
        onClose={() => {}}
      />,
    )

    const front = screen.getByLabelText('cardForm.front')
    fireEvent.change(front, { target: { value: 'きちっと' } })
    fireEvent.blur(front)
    await waitFor(() => {
      expect(screen.getByText('cardForm.templateMismatch')).toBeTruthy()
    })

    fireEvent.change(screen.getByLabelText('cardForm.meaning'), {
      target: { value: 'аккуратно' },
    })
    fireEvent.click(screen.getByText('cardForm.add'))

    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: { adjectiveClass?: string; adjectiveForms?: Record<string, string> }[]
    }
    const created = update(store.data).cards[0]
    expect(created.adjectiveClass).toBeUndefined()
    expect(created.adjectiveForms).toBeUndefined()
  })

  it('не создаёт две карточки при двойном клике', async () => {
    let resolveCheck: (value: unknown) => void = () => {}
    detectTemplateCheck.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCheck = resolve
        }),
    )
    render(
      <CardForm deckId="deck-1" initialTemplate="verb" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '行く' },
    })
    const add = screen.getByText('cardForm.add')
    fireEvent.click(add)
    fireEvent.click(add)

    resolveCheck({ status: 'ok', exact: false })
    await waitFor(() => expect(store.update).toHaveBeenCalled())
    expect(store.update).toHaveBeenCalledTimes(1)
  })

  it('берёт класс прилагательного из словаря, а не из окончания', async () => {
    detectTemplateCheck.mockResolvedValue({
      status: 'ok',
      exact: true,
      entry: {
        id: 7,
        kinds: ['naAdjective'],
        variantIds: [7],
        verbClass: null,
        adjectiveClass: 'na',
        common: true,
        usuallyKana: false,
        transitive: false,
        intransitive: false,
        misc: [],
      },
    })
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="adjective"
        onClose={() => {}}
      />,
    )

    const front = screen.getByLabelText('cardForm.front')
    fireEvent.change(front, { target: { value: 'ぬくい' } })
    fireEvent.blur(front)

    await waitFor(() => {
      expect(
        screen.getByLabelText('adjectiveForm.class').textContent,
      ).toContain('adjectiveForm.classNa')
    })
  })

  it('показывает возможные части речи и не строит формы', async () => {
    detectTemplateCheck.mockResolvedValue({
      status: 'ambiguous',
      kinds: ['noun', 'verb', 'adverb'],
    })
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="adjective"
        onClose={() => {}}
      />,
    )

    const front = screen.getByLabelText('cardForm.front')
    fireEvent.change(front, { target: { value: 'こう' } })
    fireEvent.blur(front)

    await waitFor(() => {
      expect(screen.getByText('cardForm.templateAmbiguous')).toBeTruthy()
    })
    expect(document.querySelector('#adjective-class')).toBeNull()
  })

  it('не блокирует формы для слова вне словаря, но помечает его', async () => {
    detectTemplateCheck.mockResolvedValue({ status: 'unknown' })
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="adjective"
        onClose={() => {}}
      />,
    )

    const front = screen.getByLabelText('cardForm.front')
    fireEvent.change(front, { target: { value: 'ぱぱます' } })
    fireEvent.blur(front)

    await waitFor(() => {
      expect(screen.getByText('cardForm.posUnknown')).toBeTruthy()
    })
    expect(document.querySelector('#adjective-class')).toBeTruthy()
  })

  it('проверяет, что в шаблоне кандзи ровно один иероглиф', async () => {
    detectTemplateCheck.mockResolvedValueOnce({ status: 'ok', exact: true })
    detectTemplateCheck.mockResolvedValueOnce({
      status: 'kanjiCount',
      suggested: 'word',
    })
    render(
      <CardForm deckId="deck-1" initialTemplate="kanji" onClose={() => {}} />,
    )

    expect(document.querySelector('.modal-side')).toBeTruthy()
    expect(screen.getByText('kanjiForm.sideTitle')).toBeTruthy()

    const front = screen.getByLabelText('kanjiForm.kanji')
    fireEvent.change(front, { target: { value: '山' } })
    fireEvent.blur(front)
    await waitFor(() => {
      expect(detectTemplateCheck).toHaveBeenCalledWith('山', 'kanji')
    })
    expect(document.querySelector('.base-suggestion--warning')).toBeNull()

    fireEvent.change(front, { target: { value: '山田' } })
    fireEvent.blur(front)
    await waitFor(() => {
      expect(screen.getByText('cardForm.kanjiMismatchBody')).toBeTruthy()
    })
    expect(document.querySelector('.modal-side')).toBeTruthy()

    fireEvent.click(screen.getByText('cardForm.templateMismatchAction'))
    expect(screen.queryByText('kanjiForm.sideTitle')).toBeNull()
    expect(screen.getByText('kanjiLinks.title')).toBeTruthy()
    expect(
      document.querySelector('#card-template .select-value')?.textContent,
    ).toBe('word')
  })

  it('показывает предупреждение при открытии кандзи-карточки с несколькими иероглифами', async () => {
    detectTemplateCheck.mockResolvedValue({
      status: 'kanjiCount',
      suggested: 'word',
    })
    const card = makeCard({ front: '山田', template: 'kanji' })

    render(<CardForm deckId="deck-1" card={card} onClose={() => {}} />)

    await waitFor(() => {
      expect(screen.getByText('cardForm.kanjiMismatchBody')).toBeTruthy()
    })
    expect(document.querySelector('.modal-side')).toBeTruthy()
  })

  it('даёт выбрать базовую форму, если кандидатов несколько', async () => {
    findBaseFormCandidates.mockResolvedValue([
      { base: 'よい', reading: 'ヨイ', pos: '形容詞' },
      { base: 'いい', reading: 'イイ', pos: '形容詞' },
    ])
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="adjective"
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: 'よかった' },
    })
    fireEvent.blur(screen.getByLabelText('cardForm.front'))

    await waitFor(() => {
      expect(screen.getByText('cardForm.baseSuggestionAdjective')).toBeTruthy()
    })
    fireEvent.click(screen.getByText('いい'))
    fireEvent.click(screen.getByText('cardForm.baseUseSelected'))

    await waitFor(() => {
      expect(
        (screen.getByLabelText('cardForm.front') as HTMLInputElement).value,
      ).toBe('いい')
    })
  })

  it('определяет класс по чтению для кандзи-глагола', async () => {
    render(
      <CardForm deckId="deck-1" initialTemplate="verb" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '見る' },
    })
    fireEvent.blur(screen.getByLabelText('cardForm.front'))
    await waitForForms()
    fireEvent.change(screen.getByLabelText('cardForm.reading'), {
      target: { value: 'miru' },
    })

    expect(screen.getByLabelText('verbForm.class').textContent).toContain(
      'verbForm.classIchidan',
    )
    expect((screen.getByLabelText('verbForm.te') as HTMLInputElement).value).toBe(
      '見て',
    )
  })

  it('сохраняет чтение и выбранный класс при редактировании', () => {
    const card = makeCard({
      front: '見る',
      reading: 'miru',
      template: 'verb',
      verbClass: 'godan',
    })

    render(
      <CardForm deckId="deck-1" card={card} onClose={() => {}} />,
    )

    expect((screen.getByLabelText('cardForm.reading') as HTMLInputElement).value).toBe(
      'miru',
    )
    expect(screen.getByLabelText('verbForm.class').textContent).toContain(
      'verbForm.classGodan',
    )
    expect((screen.getByLabelText('verbForm.te') as HTMLInputElement).value).toBe(
      '見って',
    )
  })

  it('сбрасывает встреченные формы при смене слова', () => {
    const card = makeCard({
      front: '食べる',
      template: 'verb',
      verbClass: 'ichidan',
      observedForms: ['食べさせられた'],
    })

    render(<CardForm deckId="deck-1" card={card} onClose={() => {}} />)

    expect(document.querySelector('.forms-observed-item')?.textContent).toContain(
      '食べさせられた',
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '行く' },
    })

    expect(document.querySelector('.forms-observed-item')).toBeNull()
  })

  it('выносит формы глагола в боковую колонку', async () => {
    render(
      <CardForm deckId="deck-1" initialTemplate="verb" onClose={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '行く' },
    })
    fireEvent.blur(screen.getByLabelText('cardForm.front'))
    await waitForForms()

    const side = document.querySelector('.modal-side')
    expect(side?.querySelector('.forms-panel')).toBeTruthy()
    expect(side?.querySelector('#verb-form-te')).toBeTruthy()
    expect(document.querySelector('#card-form .forms-panel')).toBeNull()
  })

  it('генерирует и сохраняет формы прилагательного', async () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="adjective"
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '高い' },
    })
    fireEvent.blur(screen.getByLabelText('cardForm.front'))
    await waitForForms()

    fireEvent.change(screen.getByLabelText('cardForm.meaning'), {
      target: { value: 'высокий' },
    })

    expect(screen.getByLabelText('adjectiveForm.class').textContent).toContain(
      'adjectiveForm.classI',
    )
    expect(
      (screen.getByLabelText('adjectiveForm.te') as HTMLInputElement).value,
    ).toBe('高くて')

    const side = document.querySelector('.modal-side')
    expect(side?.querySelector('.forms-panel')).toBeTruthy()
    expect(document.querySelector('#card-form .forms-panel')).toBeNull()

    fireEvent.change(screen.getByLabelText('adjectiveForm.past'), {
      target: { value: '高かった（вручную）' },
    })
    fireEvent.click(screen.getByText('cardForm.add'))

    await waitFor(() => expect(store.update).toHaveBeenCalled())
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      cards: {
        template: string
        adjectiveClass: string
        adjectiveForms: Record<string, string>
      }[]
    }
    const next = update(store.data)
    expect(next.cards[0]).toMatchObject({
      template: 'adjective',
      adjectiveClass: 'i',
      adjectiveForms: { past: '高かった（вручную）' },
    })
  })

  it('определяет на-прилагательное на -い', async () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="adjective"
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: 'きれい' },
    })
    fireEvent.blur(screen.getByLabelText('cardForm.front'))
    await waitForForms()

    expect(screen.getByLabelText('adjectiveForm.class').textContent).toContain(
      'adjectiveForm.classNa',
    )
    expect(
      (screen.getByLabelText('adjectiveForm.attributive') as HTMLInputElement)
        .value,
    ).toBe('きれいな')
  })

  it('держит правую колонку открытой у новой карточки любого шаблона', () => {
    const templates = ['word', 'phrase', 'verb', 'adjective', 'kanji'] as const
    for (const template of templates) {
      const view = render(
        <CardForm
          deckId="deck-1"
          initialTemplate={template}
          onClose={() => {}}
        />,
      )
      expect(document.querySelector('.modal-side')).toBeTruthy()
      expect(
        document.querySelector('.modal')?.classList.contains('modal-split'),
      ).toBe(true)
      view.unmount()
    }
  })

  it('не пересоздаёт правую колонку, когда в слове появляются кандзи', () => {
    render(
      <CardForm deckId="deck-1" initialTemplate="word" onClose={() => {}} />,
    )

    const side = document.querySelector('.modal-side')
    expect(side?.textContent).toContain('kanjiLinks.empty')

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '水' },
    })

    expect(document.querySelector('.modal-side')).toBe(side)
    expect(side?.textContent).toContain('kanjiLinks.title')
    expect(side?.textContent).toContain('kanjiLinks.create')
  })

  it(
    'не пересоздаёт правую колонку, когда у фразы появляются слова',
    async () => {
      render(
        <CardForm
          deckId="deck-1"
          initialTemplate="phrase"
          onClose={() => {}}
        />,
      )

      const side = document.querySelector('.modal-side')
      expect(side?.textContent).toContain('phraseBreakdown.title')
      expect(side?.textContent).toContain('phraseBreakdown.empty')

      fireEvent.change(screen.getByLabelText('phraseForm.front'), {
        target: { value: 'コーヒーを飲みます' },
      })

      await waitFor(
        () => {
          expect(side?.querySelector('.phrase-breakdown-item')).toBeTruthy()
        },
        { timeout: 10000 },
      )
      expect(document.querySelector('.modal-side')).toBe(side)
    },
    15000,
  )

  it('предзаполняет кану, кандзи и чтение из текста', () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="verb"
        initialFront="食べる"
        initialKanaForm="たべる"
        initialReading="taberu"
        onClose={() => {}}
      />,
    )

    expect(screen.getByLabelText('cardForm.front')).toHaveProperty('value', 'たべる')
    expect(screen.getByLabelText('cardForm.kanjiForm')).toHaveProperty('value', '食べる')
    expect(screen.getByLabelText('cardForm.reading')).toHaveProperty('value', 'taberu')
  })

  it('предзаполняет чтения кандзи из текста', () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="kanji"
        initialFront="食"
        initialReadings={[
          { id: 'r1', kana: 'しょく', transcription: 'shoku', type: 'on' },
          { id: 'r2', kana: 'たべる', transcription: 'taberu', type: 'kun' },
        ]}
        onClose={() => {}}
      />,
    )

    const rows = document.querySelectorAll('.kanji-row')
    expect(rows).toHaveLength(2)
    expect((rows[0].querySelector('input') as HTMLInputElement).value).toBe('しょく')
    expect((rows[1].querySelector('input') as HTMLInputElement).value).toBe('たべる')
  })

  it('не показывает иконку подсказок без чтений', () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="word"
        onClose={() => {}}
      />,
    )

    expect(document.querySelector('.reading-hint-trigger')).toBeNull()
    expect(document.querySelector('.reading-hint')).toBeNull()
  })

  it('показывает иконку чтений и открывает хинт по клику', async () => {
    lookupDictionaryReadings.mockImplementation(async (word: string) =>
      word === '赤'
        ? [
            { kana: 'あか', common: true, usuallyKana: false },
            { kana: 'せき', common: false, usuallyKana: false },
          ]
        : [],
    )
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="word"
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.kanjiForm'), {
      target: { value: '赤' },
    })

    await waitFor(() => {
      expect(document.querySelector('.reading-hint-trigger')).toBeTruthy()
    })
    expect(document.querySelector('.reading-hint')).toBeNull()
    expect(
      (screen.getByLabelText('cardForm.reading') as HTMLInputElement).value,
    ).toBe('')
    expect(
      (screen.getByLabelText('cardForm.front') as HTMLInputElement).value,
    ).toBe('')

    const trigger = document.querySelector(
      '.reading-hint-trigger',
    ) as HTMLButtonElement
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.querySelector('.reading-hint')?.textContent).toContain(
      'cardForm.readingSuggestions',
    )
    const buttons = [
      ...document.querySelectorAll<HTMLButtonElement>('.reading-hint-option'),
    ]
    expect(buttons).toHaveLength(2)
    expect(buttons[0].textContent).toContain('あか')
    expect(buttons[0].textContent).toContain('aka')
    expect(buttons[0].classList.contains('is-common')).toBe(true)
    expect(buttons[1].textContent).toContain('せき')
    expect(buttons[1].classList.contains('is-common')).toBe(false)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.querySelector('.reading-hint')).toBeNull()
    expect(document.activeElement).toBe(trigger)

    fireEvent.click(trigger)
    fireEvent.click(
      document.querySelectorAll<HTMLButtonElement>('.reading-hint-option')[1],
    )
    expect(document.querySelector('.reading-hint')).toBeNull()
    expect(
      (screen.getByLabelText('cardForm.front') as HTMLInputElement).value,
    ).toBe('せき')
    expect(
      (screen.getByLabelText('cardForm.reading') as HTMLInputElement).value,
    ).toBe('seki')
    expect(
      (screen.getByLabelText('cardForm.kanjiForm') as HTMLInputElement).value,
    ).toBe('赤')
  })

  it('переносит кандзи из поля каны в поле кандзи при выборе чтения', async () => {
    lookupDictionaryReadings.mockResolvedValue([
      { kana: 'あか', common: true, usuallyKana: false },
    ])
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="word"
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '赤' },
    })
    await waitFor(() => {
      expect(document.querySelector('.reading-hint-trigger')).toBeTruthy()
    })
    fireEvent.click(document.querySelector('.reading-hint-trigger') as HTMLElement)
    fireEvent.click(document.querySelector('.reading-hint-option') as HTMLElement)

    expect(
      (screen.getByLabelText('cardForm.kanjiForm') as HTMLInputElement).value,
    ).toBe('赤')
    expect(
      (screen.getByLabelText('cardForm.front') as HTMLInputElement).value,
    ).toBe('あか')
    expect(
      (screen.getByLabelText('cardForm.reading') as HTMLInputElement).value,
    ).toBe('aka')
  })

  it('показывает пометку «обычно каной» и не меняет написание молча', async () => {
    lookupDictionaryReadings.mockResolvedValue([
      { kana: 'うららか', common: false, usuallyKana: true },
    ])
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="word"
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.kanjiForm'), {
      target: { value: '麗らか' },
    })

    await waitFor(() => {
      expect(document.querySelector('.reading-hint-trigger')).toBeTruthy()
    })
    fireEvent.click(document.querySelector('.reading-hint-trigger') as HTMLElement)
    expect(screen.getByText('cardForm.readingUsuallyKana')).toBeTruthy()
    expect(
      (screen.getByLabelText('cardForm.reading') as HTMLInputElement).value,
    ).toBe('')
    expect(
      (screen.getByLabelText('cardForm.kanjiForm') as HTMLInputElement).value,
    ).toBe('麗らか')
    expect(
      (screen.getByLabelText('cardForm.front') as HTMLInputElement).value,
    ).toBe('')
  })

  it('подставляет чтение из словаря в кириллице по настройке', async () => {
    store.data.settings.defaultTranscription = 'cyrillic'
    lookupDictionaryReadings.mockResolvedValue([
      { kana: 'あか', common: true, usuallyKana: false },
    ])
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="word"
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.kanjiForm'), {
      target: { value: '赤' },
    })
    await waitFor(() => {
      expect(document.querySelector('.reading-hint-trigger')).toBeTruthy()
    })
    fireEvent.click(document.querySelector('.reading-hint-trigger') as HTMLElement)
    fireEvent.click(document.querySelector('.reading-hint-option') as HTMLElement)
    expect(
      (screen.getByLabelText('cardForm.reading') as HTMLInputElement).value,
    ).toBe(toCyrillic('あか'))
  })

  it(
    'подбирает чтение по разбору, если точной статьи в словаре нет',
    async () => {
      render(
        <CardForm
          deckId="deck-1"
          initialTemplate="word"
          onClose={() => {}}
        />,
      )

      fireEvent.change(screen.getByLabelText('cardForm.kanjiForm'), {
        target: { value: '優しさ' },
      })

      await waitFor(
        () => {
          expect(document.querySelector('.reading-hint-trigger')).toBeTruthy()
        },
        { timeout: 10000 },
      )
      fireEvent.click(
        document.querySelector('.reading-hint-trigger') as HTMLElement,
      )
      expect(document.querySelector('.reading-hint')?.textContent).toContain(
        'やさしさ',
      )
      fireEvent.click(
        document.querySelector('.reading-hint-option') as HTMLElement,
      )
      expect(
        (screen.getByLabelText('cardForm.reading') as HTMLInputElement).value,
      ).toBe('yasashisa')
      expect(
        (screen.getByLabelText('cardForm.kanjiForm') as HTMLInputElement).value,
      ).toBe('優しさ')
    },
    15000,
  )

  it('не показывает иконку чтений для неизвестного слова и чистого кана-ввода', async () => {
    render(
      <CardForm
        deckId="deck-1"
        initialTemplate="word"
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: 'あか' },
    })
    await waitFor(() => {
      expect(lookupDictionaryReadings).not.toHaveBeenCalled()
    })
    expect(document.querySelector('.reading-hint-trigger')).toBeNull()

    fireEvent.change(screen.getByLabelText('cardForm.front'), {
      target: { value: '' },
    })
    fireEvent.change(screen.getByLabelText('cardForm.kanjiForm'), {
      target: { value: '未知語' },
    })
    await waitFor(() => {
      expect(lookupDictionaryReadings).toHaveBeenCalledWith('未知語')
    })
    expect(document.querySelector('.reading-hint-trigger')).toBeNull()
    expect(
      (screen.getByLabelText('cardForm.reading') as HTMLInputElement).value,
    ).toBe('')
  })
})
