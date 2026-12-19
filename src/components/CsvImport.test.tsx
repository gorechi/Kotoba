// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { CsvImport } from './CsvImport'
import { makeCard, makeData, makeDeck, makeSettings } from '../test/factories'
import { CP932_CSV_BYTES } from '../test/encoding-fixtures'
import type { AppData, CardTemplate } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown as AppData,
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

beforeEach(() => {
  store.data = makeData({
    decks: [],
    cards: [],
    settings: makeSettings({ defaultTranscription: 'romaji' }),
  })
  store.update.mockReset()
  store.trackWork.mockReset()
})

afterEach(cleanup)

async function uploadCsv(
  csv: string | Uint8Array,
  template: CardTemplate = 'word',
): Promise<ReturnType<typeof render>> {
  const view = render(<CsvImport initialTemplate={template} />)
  const input = document.querySelector('input[type="file"]') as HTMLInputElement
  const content: BlobPart =
    typeof csv === 'string'
      ? csv
      : (csv.buffer.slice(
          csv.byteOffset,
          csv.byteOffset + csv.byteLength,
        ) as ArrayBuffer)
  fireEvent.change(input, {
    target: { files: [new File([content], 'cards.csv', { type: 'text/csv' })] },
  })
  await waitFor(() => {
    expect(screen.getByLabelText('data.template')).toBeTruthy()
  })
  return view
}

function chooseSelect(trigger: HTMLElement, optionText: string) {
  fireEvent.click(trigger)
  const option = screen
    .getAllByRole('option')
    .find((item) => (item.textContent ?? '').startsWith(optionText))
  if (!option) throw new Error(`Option not found: ${optionText}`)
  fireEvent.click(option)
}

function mapField(labelKey: string, columnHeader: string) {
  chooseSelect(screen.getByLabelText(labelKey), columnHeader)
}

async function clickContinue() {
  const button = screen.getByRole('button', {
    name: 'data.continue',
  }) as HTMLButtonElement
  await waitFor(
    () => {
      expect(button.disabled).toBe(false)
    },
    { timeout: 10000 },
  )
  fireEvent.click(button)
}

async function finishImport() {
  await clickContinue()
  await waitFor(() => expect(store.update).toHaveBeenCalled())
  const updater = store.update.mock.calls.at(-1)?.[0] as (
    current: AppData,
  ) => AppData
  return updater(store.data)
}

async function waitForDuplicate() {
  await waitFor(
    () => {
      expect(document.querySelector('.import-preview-duplicate')).toBeTruthy()
    },
    { timeout: 10000 },
  )
}

describe('CsvImport: шаблонные поля', () => {
  it('строит поля маппинга по возможностям шаблона', async () => {
    const word = await uploadCsv('front,meaning\n水,вода\n', 'word')
    expect(screen.getByLabelText('data.fieldKanaForm')).toBeTruthy()
    expect(screen.getByLabelText('data.fieldKanjiForm')).toBeTruthy()
    expect(screen.queryByLabelText('data.fieldFrontWord')).toBeNull()
    expect(screen.getByLabelText('data.fieldMnemonic')).toBeTruthy()
    expect(screen.queryByLabelText('data.fieldLiteral')).toBeNull()
    word.unmount()

    const phrase = await uploadCsv('front,meaning\nこんにちは,привет\n', 'phrase')
    expect(screen.getByLabelText('data.fieldFrontPhrase')).toBeTruthy()
    expect(screen.getByLabelText('data.fieldLiteral')).toBeTruthy()
    expect(screen.getByLabelText('data.fieldSituation')).toBeTruthy()
    expect(screen.getByLabelText('data.fieldExpectedResponse')).toBeTruthy()
    expect(screen.getByLabelText('data.fieldPoliteness')).toBeTruthy()
    expect(screen.queryByLabelText('data.fieldKanaForm')).toBeNull()
    phrase.unmount()

    const verb = await uploadCsv('front,meaning\n書く,писать\n', 'verb')
    expect(screen.getByLabelText('data.fieldVerbClass')).toBeTruthy()
    expect(screen.getByLabelText('data.fieldVerbForms')).toBeTruthy()
    expect(screen.getByLabelText('data.fieldObservedForms')).toBeTruthy()
    verb.unmount()

    const adjective = await uploadCsv('front,meaning\n高い,высокий\n', 'adjective')
    expect(screen.getByLabelText('data.fieldAdjectiveClass')).toBeTruthy()
    expect(screen.getByLabelText('data.fieldAdjectiveForms')).toBeTruthy()
    adjective.unmount()

    const kanji = await uploadCsv('front,meaning\n水,вода\n', 'kanji')
    expect(screen.getByLabelText('data.fieldReadings')).toBeTruthy()
    expect(screen.getByLabelText('data.fieldReadingKana')).toBeTruthy()
    expect(screen.queryByLabelText('data.fieldReading')).toBeNull()
    kanji.unmount()
  })

  it('импортирует карточку-фразу со всеми контекстными полями', async () => {
    await uploadCsv(
      [
        'front,reading,meaning,literal,situation,expectedResponse,politeness,note,mnemonic,tags',
        'お疲れ様です,otsukaresama desu,спасибо за работу,дословно,после работы,お疲れ様です,polite,заметка,мнемоника,"тег1;тег2"',
      ].join('\n'),
      'phrase',
    )
    mapField('data.fieldFrontPhrase', 'front')
    mapField('data.fieldReading', 'reading')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldLiteral', 'literal')
    mapField('data.fieldSituation', 'situation')
    mapField('data.fieldExpectedResponse', 'expectedResponse')
    mapField('data.fieldPoliteness', 'politeness')
    mapField('data.fieldNote', 'note')
    mapField('data.fieldMnemonic', 'mnemonic')
    mapField('data.fieldTags', 'tags')

    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      template: 'phrase',
      front: 'お疲れ様です',
      reading: 'otsukaresama desu',
      meaning: 'спасибо за работу',
      literal: 'дословно',
      situation: 'после работы',
      expectedResponse: 'お疲れ様です',
      politeness: 'polite',
      note: 'заметка',
      mnemonic: 'мнемоника',
      tags: ['тег1', 'тег2'],
    })
    expect(next.cards[0].kanaForm).toBeUndefined()
    expect(next.cards[0].kanjiForm).toBeUndefined()
  })

  it('не сохраняет неизвестное значение вежливости', async () => {
    await uploadCsv(
      'front,meaning,politeness\nこんにちは,привет,formal\n',
      'phrase',
    )
    mapField('data.fieldFrontPhrase', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldPoliteness', 'politeness')

    expect(screen.getAllByText('data.previewInvalid').length).toBeGreaterThan(0)
    await clickContinue()

    await waitFor(() => {
      expect(screen.getByText('data.importNoCards')).toBeTruthy()
    })
    expect(store.update).not.toHaveBeenCalled()
  })

  it('импортирует слово с kanaForm, kanjiForm и мнемоникой', async () => {
    await uploadCsv(
      'front,reading,meaning,kanaForm,kanjiForm,mnemonic\n食べる,taberu,есть,たべる,食べる,мнемоника\n',
      'word',
    )
    mapField('data.fieldKanaForm', 'kanaForm')
    mapField('data.fieldReading', 'reading')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldKanjiForm', 'kanjiForm')
    mapField('data.fieldMnemonic', 'mnemonic')

    const previewExtra =
      document.querySelector('.import-preview-extra')?.textContent ?? ''
    expect(previewExtra).toContain('data.fieldKanaForm: たべる')
    expect(previewExtra).toContain('data.fieldKanjiForm: 食べる')

    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      template: 'word',
      front: '食べる',
      reading: 'taberu',
      meaning: 'есть',
      kanaForm: 'たべる',
      kanjiForm: '食べる',
      mnemonic: 'мнемоника',
    })
  })

  it('импортирует класс, ручные формы и встреченные формы глагола', async () => {
    await uploadCsv(
      'front,reading,meaning,verbClass,verbForms,observedForms\n書く,kaku,писать,godan,"te=書いて;masu=書きます","書いた;書いて"\n',
      'verb',
    )
    mapField('data.fieldKanaForm', 'front')
    mapField('data.fieldReading', 'reading')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldVerbClass', 'verbClass')
    mapField('data.fieldVerbForms', 'verbForms')
    mapField('data.fieldObservedForms', 'observedForms')

    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      template: 'verb',
      verbClass: 'godan',
      verbForms: { te: '書いて', masu: '書きます' },
      observedForms: ['書いた', '書いて'],
    })
  })

  it('импортирует старый CSV без новых колонок как раньше', async () => {
    await uploadCsv(
      'front,reading,meaning,note,tags\nねこ,neko,кошка,заметка,"тег1;тег2"\n',
      'word',
    )
    mapField('data.fieldKanaForm', 'front')
    mapField('data.fieldReading', 'reading')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldNote', 'note')
    mapField('data.fieldTags', 'tags')

    const next = await finishImport()
    const card = next.cards[0]
    expect(card).toMatchObject({
      template: 'word',
      front: 'ねこ',
      reading: 'neko',
      meaning: 'кошка',
      note: 'заметка',
      tags: ['тег1', 'тег2'],
      mnemonic: '',
    })
    expect(card.kanaForm).toBeUndefined()
    expect(card.kanjiForm).toBeUndefined()
    expect(card.literal).toBeUndefined()
    expect(card.observedForms).toBeUndefined()
  })

  it('обновляет только размеченные поля существующей карточки', async () => {
    const existing = makeCard({
      id: 'word-1',
      deckId: 'deck-1',
      template: 'word',
      front: '食べる',
      reading: 'taberu',
      meaning: 'есть',
      note: 'старая заметка',
      mnemonic: 'старая мнемоника',
      tags: ['старый'],
      kanaForm: 'たべる',
      kanjiForm: '食べる',
    })
    store.data = makeData({
      decks: [makeDeck({ id: 'deck-1', defaultTemplate: 'word' })],
      cards: [existing],
    })
    await uploadCsv('front,meaning,mnemonic\n食べる,кушать,новая мнемоника\n', 'word')
    mapField('data.fieldKanaForm', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldMnemonic', 'mnemonic')
    fireEvent.click(screen.getByText('data.existingDeck'))
    await waitForDuplicate()
    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )

    const next = await finishImport()
    const updated = next.cards.find((card) => card.id === 'word-1')
    expect(updated).toMatchObject({
      front: '食べる',
      meaning: 'кушать',
      mnemonic: 'новая мнемоника',
      note: 'старая заметка',
      tags: ['старый'],
      kanaForm: 'たべる',
      kanjiForm: '食べる',
      reading: 'taberu',
    })
    expect(updated?.srs).toEqual(existing.srs)
    expect(updated?.order).toBe(existing.order)
    expect(updated?.createdAt).toBe(existing.createdAt)
  })

  it('не стирает неразмеченные поля контекста фразы при обновлении', async () => {
    const existing = makeCard({
      id: 'phrase-1',
      deckId: 'deck-1',
      template: 'phrase',
      front: 'お疲れ様です',
      reading: 'otsukaresama desu',
      meaning: 'спасибо за работу',
      literal: 'дословно',
      situation: 'после работы',
      expectedResponse: 'お疲れ様です',
      politeness: 'polite',
    })
    store.data = makeData({
      decks: [makeDeck({ id: 'deck-1', defaultTemplate: 'phrase' })],
      cards: [existing],
    })
    await uploadCsv(
      'front,meaning\nお疲れ様です,спасибо за работу\n',
      'phrase',
    )
    mapField('data.fieldFrontPhrase', 'front')
    mapField('data.fieldMeaning', 'meaning')
    fireEvent.click(screen.getByText('data.existingDeck'))
    await waitForDuplicate()
    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )

    const next = await finishImport()
    const updated = next.cards.find((card) => card.id === 'phrase-1')
    expect(updated).toMatchObject({
      literal: 'дословно',
      situation: 'после работы',
      expectedResponse: 'お疲れ様です',
      politeness: 'polite',
    })
  })
})

describe('CsvImport: чтения кандзи', () => {
  it('импортирует несколько чтений с типами и показывает их в предпросмотре', async () => {
    await uploadCsv(
      'front,meaning,readings\n願,желание,"がん:on;ねがう:kun;ねがい:kun"\n',
      'kanji',
    )
    mapField('data.fieldFrontKanji', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldReadings', 'readings')

    const preview = document.querySelector('.import-preview-card')?.textContent ?? ''
    expect(preview).toContain('がん (kanjiForm.readingTypeOn)')
    expect(preview).toContain('ねがう (kanjiForm.readingTypeKun)')
    expect(preview).toContain('ねがい (kanjiForm.readingTypeKun)')

    const next = await finishImport()
    const card = next.cards[0]
    expect(card.readings).toHaveLength(3)
    expect(
      card.readings.map(({ kana, type, transcription }) => ({
        kana,
        type,
        transcription,
      })),
    ).toEqual([
      { kana: 'がん', type: 'on', transcription: 'gan' },
      { kana: 'ねがう', type: 'kun', transcription: 'negau' },
      { kana: 'ねがい', type: 'kun', transcription: 'negai' },
    ])
  })

  it('определяет тип чтения, если он не указан явно', async () => {
    await uploadCsv(
      'front,meaning,readings\n願,желание,"がん;ねがう"\n',
      'kanji',
    )
    mapField('data.fieldFrontKanji', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldReadings', 'readings')

    const next = await finishImport()
    expect(next.cards[0].readings.map((item) => [item.kana, item.type])).toEqual([
      ['がん', 'on'],
      ['ねがう', 'kun'],
    ])
  })

  it('заполняет чтения из KANJIDIC2, если они не заданы', async () => {
    await uploadCsv('front,meaning\n願,желание\n', 'kanji')
    mapField('data.fieldFrontKanji', 'front')
    mapField('data.fieldMeaning', 'meaning')

    const next = await finishImport()
    expect(
      next.cards[0].readings.map(({ kana, type, transcription }) => ({
        kana,
        type,
        transcription,
      })),
    ).toEqual([
      { kana: 'がん', type: 'on', transcription: 'gan' },
      { kana: 'ねがう', type: 'kun', transcription: 'negau' },
      { kana: 'ねがい', type: 'kun', transcription: 'negai' },
    ])
  })

  it('сохраняет импорт одного старого чтения', async () => {
    await uploadCsv(
      'front,meaning,readingKana,readingTranscription\n水,вода,みず,mizu\n',
      'kanji',
    )
    mapField('data.fieldFrontKanji', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldReadingKana', 'readingKana')
    mapField('data.fieldReadingTranscription', 'readingTranscription')

    const next = await finishImport()
    expect(next.cards[0].readings).toHaveLength(1)
    expect(next.cards[0].readings[0]).toMatchObject({
      kana: 'みず',
      transcription: 'mizu',
      type: 'kun',
    })
  })

  it('не создаёт пустые чтения из пустых колонок', async () => {
    await uploadCsv(
      'front,meaning,readingKana,readingTranscription\n漢字,иероглифы,,\n',
      'kanji',
    )
    mapField('data.fieldFrontKanji', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldReadingKana', 'readingKana')
    mapField('data.fieldReadingTranscription', 'readingTranscription')

    const next = await finishImport()
    expect(next.cards[0].readings).toEqual([])
  })

  it('не сохраняет неизвестный тип чтения', async () => {
    await uploadCsv(
      'front,meaning,readings\n願,желание,がん:wrong\n',
      'kanji',
    )
    mapField('data.fieldFrontKanji', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldReadings', 'readings')

    expect(screen.getAllByText('data.previewInvalid').length).toBeGreaterThan(0)
    await clickContinue()
    await waitFor(() => {
      expect(screen.getByText('data.importNoCards')).toBeTruthy()
    })
    expect(store.update).not.toHaveBeenCalled()
  })

  it('при обновлении по умолчанию добавляет чтения к существующим', async () => {
    const existing = makeCard({
      id: 'kanji-1',
      deckId: 'deck-1',
      template: 'kanji',
      front: '水',
      reading: '',
      meaning: 'вода',
      readings: [
        { id: 'r1', kana: 'みず', transcription: 'mizu', type: 'kun' },
        { id: 'r2', kana: 'すい', transcription: 'sui', type: 'on' },
      ],
    })
    store.data = makeData({
      decks: [makeDeck({ id: 'deck-1', defaultTemplate: 'kanji' })],
      cards: [existing],
    })
    await uploadCsv(
      'front,meaning,readings\n水,вода,"みず:kun;しょう:on"\n',
      'kanji',
    )
    mapField('data.fieldFrontKanji', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldReadings', 'readings')
    fireEvent.click(screen.getByText('data.existingDeck'))
    await waitForDuplicate()
    expect(screen.getByLabelText('data.readingUpdate').textContent).toContain(
      'data.readingUpdateMerge',
    )
    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )

    const next = await finishImport()
    const updated = next.cards.find((card) => card.id === 'kanji-1')
    expect(updated?.readings.map((item) => item.kana)).toEqual([
      'みず',
      'すい',
      'しょう',
    ])
    expect(updated?.readings[0].id).toBe('r1')
    expect(updated?.readings[1].id).toBe('r2')
  })

  it('при обновлении может заменить чтения существующей карточки', async () => {
    const existing = makeCard({
      id: 'kanji-1',
      deckId: 'deck-1',
      template: 'kanji',
      front: '水',
      reading: '',
      meaning: 'вода',
      readings: [
        { id: 'r1', kana: 'みず', transcription: 'mizu', type: 'kun' },
        { id: 'r2', kana: 'すい', transcription: 'sui', type: 'on' },
      ],
    })
    store.data = makeData({
      decks: [makeDeck({ id: 'deck-1', defaultTemplate: 'kanji' })],
      cards: [existing],
    })
    await uploadCsv(
      'front,meaning,readings\n水,вода,みず:kun\n',
      'kanji',
    )
    mapField('data.fieldFrontKanji', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldReadings', 'readings')
    fireEvent.click(screen.getByText('data.existingDeck'))
    await waitForDuplicate()
    chooseSelect(
      screen.getByLabelText('data.readingUpdate'),
      'data.readingUpdateReplace',
    )
    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )

    const next = await finishImport()
    const updated = next.cards.find((card) => card.id === 'kanji-1')
    expect(updated?.readings.map((item) => item.kana)).toEqual(['みず'])
  })
})

describe('CsvImport: дубли', () => {
  it('находит дубликат по лемме в другой колоде и обновляет его', async () => {
    const existing = makeCard({
      id: 'eat',
      deckId: 'other-deck',
      template: 'verb',
      front: '食べる',
      reading: 'taberu',
      meaning: 'есть',
    })
    store.data = makeData({
      decks: [
        makeDeck({ id: 'other-deck', name: 'Другая', defaultTemplate: 'verb' }),
      ],
      cards: [existing],
    })
    await uploadCsv('front,meaning\n食べた,съел\n', 'verb')
    mapField('data.fieldKanaForm', 'front')
    mapField('data.fieldMeaning', 'meaning')
    await waitForDuplicate()

    const meta =
      document.querySelector('.import-preview-duplicate-meta')?.textContent ?? ''
    expect(meta).toContain('data.duplicateOfDeck')
    expect(meta).toContain('data.duplicateReasonLemma')

    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )
    const next = await finishImport()
    expect(next.cards).toHaveLength(1)
    expect(next.cards[0]).toMatchObject({
      id: 'eat',
      deckId: 'other-deck',
      template: 'verb',
      meaning: 'съел',
    })
  })

  it('не считает дублем омонимы с разными значениями', async () => {
    const existing = makeCard({
      id: 'bridge',
      deckId: 'deck-1',
      template: 'word',
      front: 'はし',
      meaning: 'мост',
    })
    store.data = makeData({
      decks: [makeDeck({ id: 'deck-1', defaultTemplate: 'word' })],
      cards: [existing],
    })
    await uploadCsv('front,meaning\nはし,палочки\n', 'word')
    mapField('data.fieldKanaForm', 'front')
    mapField('data.fieldMeaning', 'meaning')

    await waitFor(
      () => {
        expect(screen.getByText('data.noDuplicates')).toBeTruthy()
      },
      { timeout: 10000 },
    )
    expect(document.querySelector('.import-preview-duplicate')).toBeNull()

    const next = await finishImport()
    expect(next.cards).toHaveLength(2)
  })

  it('находит повтор строки внутри файла и обновляет её', async () => {
    await uploadCsv(
      'front,meaning\nぬへへふ,первый\nぬへへふ,второй\n',
      'word',
    )
    mapField('data.fieldKanaForm', 'front')
    mapField('data.fieldMeaning', 'meaning')
    await waitForDuplicate()

    const meta =
      document.querySelector('.import-preview-duplicate-meta')?.textContent ?? ''
    expect(meta).toContain('data.duplicateRow')
    expect(meta).toContain('data.duplicateReasonExact')

    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction').at(-1) as HTMLElement,
      'data.duplicateUpdate',
    )
    const next = await finishImport()
    expect(next.cards).toHaveLength(1)
    expect(next.cards[0]).toMatchObject({
      front: 'ぬへへふ',
      meaning: 'второй',
    })
  })
})

describe('CsvImport: безопасное обновление', () => {
  it('меняет только перевод и показывает разницу в предпросмотре', async () => {
    const existing = makeCard({
      id: 'word-1',
      deckId: 'deck-1',
      template: 'word',
      front: '食べる',
      reading: 'taberu',
      meaning: 'есть',
      note: 'старая заметка',
      mnemonic: 'старая мнемоника',
      tags: ['старый'],
      kanaForm: 'たべる',
      kanjiForm: '食べる',
    })
    store.data = makeData({
      decks: [makeDeck({ id: 'deck-1', defaultTemplate: 'word' })],
      cards: [existing],
    })
    await uploadCsv('front,meaning\n食べる,кушать\n', 'word')
    mapField('data.fieldKanaForm', 'front')
    mapField('data.fieldMeaning', 'meaning')
    fireEvent.click(screen.getByText('data.existingDeck'))
    await waitForDuplicate()
    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )

    await waitFor(() => {
      const changes =
        document.querySelector('.import-preview-changes')?.textContent ?? ''
      expect(changes).toContain('data.fieldMeaning')
      expect(changes).toContain('есть')
      expect(changes).toContain('кушать')
      expect(changes).not.toContain('data.fieldNote')
    })

    const next = await finishImport()
    const updated = next.cards.find((card) => card.id === 'word-1')
    expect(updated).toMatchObject({
      front: '食べる',
      meaning: 'кушать',
      reading: 'taberu',
      note: 'старая заметка',
      mnemonic: 'старая мнемоника',
      tags: ['старый'],
      kanaForm: 'たべる',
      kanjiForm: '食べる',
      template: 'word',
    })
    expect(updated?.srs).toEqual(existing.srs)
    expect(updated?.order).toBe(existing.order)
    expect(updated?.createdAt).toBe(existing.createdAt)
  })

  it('пустые размеченные ячейки не стирают заполненные поля', async () => {
    const existing = makeCard({
      id: 'word-1',
      deckId: 'deck-1',
      template: 'word',
      front: '食べる',
      reading: 'taberu',
      meaning: 'старый перевод',
      note: 'заметка',
      mnemonic: 'мнемоника',
      tags: ['тег'],
    })
    store.data = makeData({
      decks: [makeDeck({ id: 'deck-1', defaultTemplate: 'word' })],
      cards: [existing],
    })
    await uploadCsv(
      'front,meaning,note,mnemonic,tags\n食べる,новый перевод,,,\n',
      'word',
    )
    mapField('data.fieldKanaForm', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldNote', 'note')
    mapField('data.fieldMnemonic', 'mnemonic')
    mapField('data.fieldTags', 'tags')
    fireEvent.click(screen.getByText('data.existingDeck'))
    await waitForDuplicate()
    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )

    const next = await finishImport()
    const updated = next.cards.find((card) => card.id === 'word-1')
    expect(updated).toMatchObject({
      meaning: 'новый перевод',
      note: 'заметка',
      mnemonic: 'мнемоника',
      tags: ['тег'],
    })
  })

  it('сохраняет шаблон без явной галочки и меняет по ней', async () => {
    const existing = makeCard({
      id: 'word-1',
      deckId: 'deck-1',
      template: 'word',
      front: '水',
      meaning: 'вода',
    })
    store.data = makeData({
      decks: [makeDeck({ id: 'deck-1', defaultTemplate: 'word' })],
      cards: [existing],
    })
    const first = await uploadCsv('front,meaning\n水,вода (фраза)\n', 'phrase')
    mapField('data.fieldFrontPhrase', 'front')
    mapField('data.fieldMeaning', 'meaning')
    fireEvent.click(screen.getByText('data.existingDeck'))
    await waitForDuplicate()
    const checkbox = screen.getByLabelText('data.updateTemplate') as HTMLInputElement
    expect(checkbox.checked).toBe(false)
    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )
    const firstNext = await finishImport()
    expect(firstNext.cards.find((card) => card.id === 'word-1')).toMatchObject({
      template: 'word',
      meaning: 'вода (фраза)',
    })
    first.unmount()

    await uploadCsv('front,meaning\n水,вода (снова)\n', 'phrase')
    mapField('data.fieldFrontPhrase', 'front')
    mapField('data.fieldMeaning', 'meaning')
    fireEvent.click(screen.getByText('data.existingDeck'))
    await waitForDuplicate()
    fireEvent.click(screen.getByLabelText('data.updateTemplate'))
    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )
    const secondNext = await finishImport()
    expect(secondNext.cards.find((card) => card.id === 'word-1')).toMatchObject({
      template: 'phrase',
      meaning: 'вода (снова)',
    })
  })

  it('объединяет теги и встреченные формы по умолчанию и умеет заменить', async () => {
    const existing = makeCard({
      id: 'verb-1',
      deckId: 'deck-1',
      template: 'verb',
      front: '書く',
      reading: 'kaku',
      meaning: 'писать',
      tags: ['старый'],
      observedForms: ['書いた'],
    })
    store.data = makeData({
      decks: [makeDeck({ id: 'deck-1', defaultTemplate: 'verb' })],
      cards: [existing],
    })
    const first = await uploadCsv(
      'front,meaning,tags,observedForms\n書く,писать,"новый","書いて"\n',
      'verb',
    )
    mapField('data.fieldKanaForm', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldTags', 'tags')
    mapField('data.fieldObservedForms', 'observedForms')
    fireEvent.click(screen.getByText('data.existingDeck'))
    await waitForDuplicate()
    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )
    await waitFor(() => {
      const changes =
        document.querySelector('.import-preview-changes')?.textContent ?? ''
      expect(changes).toContain('data.fieldTags')
      expect(changes).toContain('data.fieldObservedForms')
    })
    const firstNext = await finishImport()
    expect(firstNext.cards.find((card) => card.id === 'verb-1')).toMatchObject({
      tags: ['старый', 'новый'],
      observedForms: ['書いた', '書いて'],
    })
    first.unmount()

    await uploadCsv(
      'front,meaning,tags,observedForms\n書く,писать,"только","только форма"\n',
      'verb',
    )
    mapField('data.fieldKanaForm', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldTags', 'tags')
    mapField('data.fieldObservedForms', 'observedForms')
    fireEvent.click(screen.getByText('data.existingDeck'))
    await waitForDuplicate()
    chooseSelect(screen.getByLabelText('data.tagUpdate'), 'data.readingUpdateReplace')
    chooseSelect(
      screen.getByLabelText('data.observedFormsUpdate'),
      'data.readingUpdateReplace',
    )
    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )
    const secondNext = await finishImport()
    expect(secondNext.cards.find((card) => card.id === 'verb-1')).toMatchObject({
      tags: ['только'],
      observedForms: ['только форма'],
    })
  })
})

describe('CsvImport: кодировки', () => {
  it('читает CP932 из японского Excel и импортирует японский текст', async () => {
    await uploadCsv(CP932_CSV_BYTES, 'word')
    await waitFor(() => {
      expect(
        document.querySelector('.data-encoding-sample')?.textContent,
      ).toContain('単語')
    })
    mapField('data.fieldKanaForm', 'front')
    mapField('data.fieldReading', 'reading')
    mapField('data.fieldMeaning', 'meaning')

    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      front: '単語',
      reading: 'たんご',
      meaning: 'word',
    })
  })

  it('ручной выбор кодировки пересчитывает таблицу и сбрасывает маппинг', async () => {
    await uploadCsv(CP932_CSV_BYTES, 'word')
    await waitFor(() => {
      expect(
        document.querySelector('.data-encoding-sample')?.textContent,
      ).toContain('単語')
    })
    mapField('data.fieldKanaForm', 'front')

    chooseSelect(screen.getByLabelText('data.encoding'), 'data.encodingWindows1251')
    await waitFor(() => {
      expect(
        document.querySelector('.data-encoding-sample')?.textContent,
      ).not.toContain('単語')
    })
    expect(screen.getByLabelText('data.fieldKanaForm').textContent).toContain(
      'data.selectColumn',
    )

    chooseSelect(screen.getByLabelText('data.encoding'), 'data.encodingShiftJis')
    await waitFor(() => {
      expect(
        document.querySelector('.data-encoding-sample')?.textContent,
      ).toContain('単語')
    })
  })
})
