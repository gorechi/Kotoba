// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { CsvImport } from './CsvImport'
import { makeCard, makeData, makeDeck, makeSettings } from '../test/factories'
import { CP932_CSV_BYTES } from '../test/encoding-fixtures'
import { clearImportSnapshot, getImportSnapshot } from '../lib/import-undo'
import { exportCardsToCsv } from '../lib/csv-export'
import type { AppData, CardTemplate, KotobaApi } from '../types'

const { store } = vi.hoisted(() => ({
  store: {
    data: null as unknown as AppData,
    update: vi.fn(),
    trackWork: vi.fn(),
    replaceData: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}(${Object.values(params).join(',')})` : key,
  }),
}))

beforeEach(() => {
  store.data = makeData({
    decks: [],
    cards: [],
    settings: makeSettings({ defaultTranscription: 'romaji' }),
  })
  store.update.mockReset()
  store.trackWork.mockReset()
  store.replaceData.mockReset()
  clearImportSnapshot()
})

afterEach(() => {
  cleanup()
  clearImportSnapshot()
  delete window.kotoba
})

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
      'front,meaning,readingKana,readingTranscription\n水,вода,,\n',
      'kanji',
    )
    mapField('data.fieldFrontKanji', 'front')
    mapField('data.fieldMeaning', 'meaning')
    mapField('data.fieldReadingKana', 'readingKana')
    mapField('data.fieldReadingTranscription', 'readingTranscription')
    fireEvent.click(screen.getByLabelText('data.autofill'))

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

  it('ручной выбор кодировки пересчитывает таблицу и заново сопоставляет колонки', async () => {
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
      'front',
    )

    chooseSelect(screen.getByLabelText('data.encoding'), 'data.encodingShiftJis')
    await waitFor(() => {
      expect(
        document.querySelector('.data-encoding-sample')?.textContent,
      ).toContain('単語')
    })
  })
})

describe('CsvImport: автосопоставление колонок', () => {
  it('заполняет маппинг по английским заголовкам и импортирует без ручной разметки', async () => {
    await uploadCsv(
      'front,reading,meaning,note,tags\n水,みず,вода,заметка,тег\n',
      'word',
    )

    expect(screen.getByLabelText('data.fieldKanaForm').textContent).toContain(
      'front',
    )
    expect(screen.getByLabelText('data.fieldReading').textContent).toContain(
      'reading',
    )
    expect(screen.getByLabelText('data.fieldMeaning').textContent).toContain(
      'meaning',
    )
    expect(document.querySelectorAll('.mapping-auto').length).toBeGreaterThanOrEqual(5)

    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      front: '水',
      reading: 'みず',
      meaning: 'вода',
      note: 'заметка',
      tags: ['тег'],
    })
  })

  it('распознаёт русские заголовки', async () => {
    await uploadCsv('Слово,Чтение,Перевод\n水,みず,вода\n', 'word')
    expect(screen.getByLabelText('data.fieldKanaForm').textContent).toContain(
      'Слово',
    )
    expect(screen.getByLabelText('data.fieldMeaning').textContent).toContain(
      'Перевод',
    )

    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      front: '水',
      reading: 'みず',
      meaning: 'вода',
    })
  })

  it('предлагает сопоставление по порядку для файла без заголовков', async () => {
    await uploadCsv('ねこ,neko,кошка\n', 'word')
    const headerCheckbox = screen.getByLabelText(
      'data.headerRow',
    ) as HTMLInputElement
    expect(headerCheckbox.checked).toBe(false)
    expect(screen.getByText('data.orderSuggestion')).toBeTruthy()
    const continueButton = screen.getByRole('button', {
      name: 'data.continue',
    }) as HTMLButtonElement
    expect(continueButton.disabled).toBe(true)

    fireEvent.click(
      screen.getByRole('button', { name: 'data.applyOrderSuggestion' }),
    )
    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      front: 'ねこ',
      reading: 'neko',
      meaning: 'кошка',
    })
  })

  it('не перезаписывает ручной маппинг при смене шаблона', async () => {
    await uploadCsv('front,meaning,note\n水,вода,заметка\n', 'word')
    mapField('data.fieldNote', 'meaning')
    chooseSelect(screen.getByLabelText('data.template'), 'verb')
    expect(screen.getByLabelText('data.fieldNote').textContent).toContain(
      'meaning',
    )
  })
})

describe('CsvImport: автозаполнение чтений', () => {
  it('подставляет чтение и формы слова с кандзи и показывает это в предпросмотре', async () => {
    await uploadCsv('front,meaning\n食べる,есть\n', 'word')
    await waitFor(() => {
      const preview = document.querySelector('.import-preview-card')?.textContent ?? ''
      expect(preview).toContain('taberu')
      expect(preview).toContain('たべる')
      expect(preview).toContain('食べる')
    })
    const auto = document.querySelector('.import-preview-auto')?.textContent ?? ''
    expect(auto).toContain('data.autofillPreview')
    expect(auto).toContain('data.fieldReading')

    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      front: '食べる',
      reading: 'taberu',
      meaning: 'есть',
      kanaForm: 'たべる',
      kanjiForm: '食べる',
    })
  })

  it('собирает чтение фразы с пробелами и не перезаписывает явное чтение', async () => {
    const phrase = await uploadCsv(
      'front,meaning\nお疲れ様です,спасибо\n',
      'phrase',
    )
    await waitFor(() => {
      expect(
        document.querySelector('.import-preview-card')?.textContent,
      ).toContain('otsukaresama desu')
    })
    const nextPhrase = await finishImport()
    expect(nextPhrase.cards[0]).toMatchObject({
      front: 'お疲れ様です',
      reading: 'otsukaresama desu',
      meaning: 'спасибо',
    })
    phrase.unmount()

    const word = await uploadCsv(
      'front,reading,meaning\n食べる,tabemono,есть\n',
      'word',
    )
    await waitFor(() => {
      expect(document.querySelector('.import-preview-auto')).toBeTruthy()
    })
    expect(
      document.querySelector('.import-preview-auto')?.textContent,
    ).not.toContain('data.fieldReading')
    const nextWord = await finishImport()
    expect(nextWord.cards[0]).toMatchObject({
      reading: 'tabemono',
      kanaForm: 'たべる',
      kanjiForm: '食べる',
    })
    word.unmount()
  })

  it('заполняет классы глагола и прилагательного из словаря', async () => {
    const verb = await uploadCsv('front,meaning\n書く,писать\n', 'verb')
    const nextVerb = await finishImport()
    expect(nextVerb.cards[0]).toMatchObject({
      reading: 'kaku',
      verbClass: 'godan',
    })
    verb.unmount()

    const adjective = await uploadCsv('front,meaning\n高い,высокий\n', 'adjective')
    const nextAdjective = await finishImport()
    expect(nextAdjective.cards[0]).toMatchObject({
      reading: 'takai',
      adjectiveClass: 'i',
    })
    adjective.unmount()
  })

  it('позволяет отключить автозаполнение', async () => {
    await uploadCsv('front,meaning\n食べる,есть\n', 'word')
    await waitFor(() => {
      expect(document.querySelector('.import-preview-auto')).toBeTruthy()
    })
    fireEvent.click(screen.getByLabelText('data.autofill'))
    await waitFor(() => {
      expect(document.querySelector('.import-preview-auto')).toBeNull()
    })
    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      front: '食べる',
      reading: '',
      meaning: 'есть',
    })
    expect(next.cards[0].kanaForm).toBeUndefined()
    expect(next.cards[0].kanjiForm).toBeUndefined()
  })
})

describe('CsvImport: отмена импорта и страховочная копия', () => {
  it('сохраняет снимок и возвращает данные по кнопке отмены', async () => {
    const original = store.data
    const backupBeforeImport = vi.fn().mockResolvedValue('C:\\backups\\copy.json')
    window.kotoba = {
      backupBeforeImport,
    } as unknown as KotobaApi

    await uploadCsv('front,meaning\n水,вода\n', 'word')
    await finishImport()
    expect(backupBeforeImport).toHaveBeenCalledWith(original)
    expect(getImportSnapshot()).toBe(original)

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'settings.undoImport' }),
      ).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: 'settings.undoImport' }))
    expect(store.replaceData).toHaveBeenCalledWith(original)
    expect(getImportSnapshot()).toBeNull()
    expect(screen.getByText('settings.noticeImportUndone')).toBeTruthy()
  })

  it('при ошибке страховочной копии спрашивает подтверждение продолжения', async () => {
    const backupBeforeImport = vi.fn().mockRejectedValue(new Error('disk full'))
    window.kotoba = {
      backupBeforeImport,
    } as unknown as KotobaApi

    await uploadCsv('front,meaning\n水,вода\n', 'word')
    const continueButton = screen.getByRole('button', {
      name: 'data.continue',
    }) as HTMLButtonElement
    await waitFor(() => {
      expect(continueButton.disabled).toBe(false)
    })
    fireEvent.click(continueButton)

    await waitFor(() => {
      expect(screen.getByText('data.importBackupFailedTitle')).toBeTruthy()
    })
    expect(store.update).not.toHaveBeenCalled()
    expect(backupBeforeImport).toHaveBeenCalledTimes(1)

    fireEvent.click(
      screen.getByRole('button', { name: 'data.importContinueWithoutBackup' }),
    )
    await waitFor(() => expect(store.update).toHaveBeenCalled())
    expect(backupBeforeImport).toHaveBeenCalledTimes(1)
    expect(getImportSnapshot()).not.toBeNull()
  })
})

describe('CsvImport: валидация строк', () => {
  it('объясняет пропуск двух кандзи в шаблоне кандзи', async () => {
    await uploadCsv('front,meaning\n漢字,иероглифы\n', 'kanji')

    await waitFor(() => {
      expect(screen.getByText('data.validation.kanjiSingle')).toBeTruthy()
    })
    expect(document.querySelector('.import-preview-issue.is-error')).toBeTruthy()
    await waitFor(
      () => {
        expect(screen.getByText('data.previewSummaryErrors(1)')).toBeTruthy()
      },
      { timeout: 10000 },
    )
    expect(screen.getByText('data.previewWillSkip(1)')).toBeTruthy()

    await clickContinue()
    await waitFor(() => {
      expect(screen.getByText('data.importNoCards')).toBeTruthy()
    })
    expect(store.update).not.toHaveBeenCalled()
  })

  it('показывает причину неверной вежливости и не сохраняет строку', async () => {
    await uploadCsv(
      'front,meaning,politeness\nこんにちは,привет,formal\n',
      'phrase',
    )

    await waitFor(() => {
      expect(screen.getByText('data.validation.politenessInvalid')).toBeTruthy()
    })
    await clickContinue()
    await waitFor(() => {
      expect(screen.getByText('data.importNoCards')).toBeTruthy()
    })
    expect(store.update).not.toHaveBeenCalled()
  })

  it('предупреждает о непохожем на кану написании, но не блокирует импорт', async () => {
    await uploadCsv('front,meaning\nabc,letters\n', 'kana')

    await waitFor(() => {
      expect(screen.getByText('data.validation.kanaFrontNotKana')).toBeTruthy()
    })
    expect(
      document.querySelector('.import-preview-issue.is-warning'),
    ).toBeTruthy()

    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      template: 'kana',
      front: 'abc',
      meaning: 'letters',
    })
  })

  it('считает новые строки, дубликаты, ошибки и план импорта', async () => {
    const existing = makeCard({
      id: 'water',
      deckId: 'deck-1',
      template: 'word',
      front: '水',
      reading: 'mizu',
      meaning: 'вода',
    })
    store.data = makeData({
      decks: [makeDeck({ id: 'deck-1', defaultTemplate: 'word' })],
      cards: [existing],
    })
    await uploadCsv(
      'front,meaning\n水,вода\n火,огонь\n木,\n風,ветер\n',
      'word',
    )

    await waitFor(
      () => {
        expect(screen.getByText('data.previewSummaryDuplicates(1)')).toBeTruthy()
      },
      { timeout: 10000 },
    )
    expect(screen.getByText('data.previewSummaryNew(2)')).toBeTruthy()
    expect(screen.getByText('data.previewSummaryErrors(1)')).toBeTruthy()
    expect(screen.getByText('data.previewWillAdd(2)')).toBeTruthy()
    expect(screen.getByText('data.previewWillUpdate(0)')).toBeTruthy()
    expect(screen.getByText('data.previewWillSkip(2)')).toBeTruthy()
    expect(
      screen.getByText('data.validation.meaningRequired: 1'),
    ).toBeTruthy()

    chooseSelect(
      screen.getAllByLabelText('data.duplicateAction')[0],
      'data.duplicateUpdate',
    )
    expect(screen.getByText('data.previewWillUpdate(1)')).toBeTruthy()
    expect(screen.getByText('data.previewWillSkip(1)')).toBeTruthy()
  })
})

describe('CsvImport: полный предпросмотр', () => {
  it('фильтрует строки по статусу и ищет по содержимому', async () => {
    const existing = makeCard({
      id: 'water',
      deckId: 'deck-1',
      template: 'word',
      front: '水',
      reading: 'mizu',
      meaning: 'вода',
    })
    store.data = makeData({
      decks: [makeDeck({ id: 'deck-1', defaultTemplate: 'word' })],
      cards: [existing],
    })
    await uploadCsv(
      'front,meaning\n水,вода\n火,огонь\n木,\n風,ветер\n',
      'word',
    )

    await waitFor(
      () => {
        expect(screen.getByText('data.previewSummaryDuplicates(1)')).toBeTruthy()
      },
      { timeout: 10000 },
    )
    const bodyRows = () =>
      document.querySelectorAll('.import-preview-row:not(.import-preview-row--head)')
    expect(bodyRows()).toHaveLength(4)

    fireEvent.click(screen.getByRole('button', { name: 'data.previewFilterErrors' }))
    expect(bodyRows()).toHaveLength(1)
    expect(
      document.querySelector('.import-preview-card')?.textContent,
    ).toContain('data.validation.meaningRequired')

    fireEvent.click(
      screen.getByRole('button', { name: 'data.previewFilterDuplicates' }),
    )
    expect(bodyRows()).toHaveLength(1)
    expect(document.querySelector('.import-preview-duplicate')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'data.previewFilterNew' }))
    expect(bodyRows()).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: 'data.previewFilterAll' }))
    const search = screen.getByLabelText('data.previewSearch')
    fireEvent.change(search, { target: { value: 'огонь' } })
    expect(bodyRows()).toHaveLength(1)
    expect(document.querySelector('.import-preview-card')?.textContent).toContain(
      'огонь',
    )

    fireEvent.change(search, { target: { value: 'нет такого' } })
    expect(screen.getByText('data.previewNoMatches')).toBeTruthy()
    expect(bodyRows()).toHaveLength(0)
  })

  it('показывает поля фразы в предпросмотре', async () => {
    await uploadCsv(
      'front,meaning,literal,situation,expectedResponse,politeness\nお疲れ様です,спасибо,дословно,после работы,お疲れ様です,polite\n',
      'phrase',
    )
    await waitFor(() => {
      expect(document.querySelector('.import-preview-card')).toBeTruthy()
    })
    const text = document.querySelector('.import-preview-card')?.textContent ?? ''
    expect(text).toContain('data.fieldLiteral')
    expect(text).toContain('дословно')
    expect(text).toContain('data.fieldSituation')
    expect(text).toContain('после работы')
    expect(text).toContain('data.fieldExpectedResponse')
    expect(text).toContain('data.fieldPoliteness')
  })

  it('листает файл из 100+ строк', async () => {
    const alphabet =
      'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'
    const lines = Array.from(
      { length: 101 },
      (_, index) =>
        `${alphabet[Math.floor(index / alphabet.length)]}${alphabet[index % alphabet.length]},значение ${index + 1}`,
    )
    await uploadCsv(`front,meaning\n${lines.join('\n')}\n`, 'kana')

    await waitFor(
      () => {
        expect(screen.getByText('data.previewPageInfo(1,6)')).toBeTruthy()
      },
      { timeout: 10000 },
    )
    const bodyRows = () =>
      document.querySelectorAll('.import-preview-row:not(.import-preview-row--head)')
    expect(bodyRows()).toHaveLength(20)

    for (let step = 0; step < 5; step += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'data.previewNext' }))
    }
    expect(screen.getByText('data.previewPageInfo(6,6)')).toBeTruthy()
    const lastPageRows = [...bodyRows()]
    expect(lastPageRows).toHaveLength(1)
    expect(
      lastPageRows[0].querySelector('.import-preview-index')?.textContent,
    ).toBe('101')
  })
})

describe('CsvImport: буфер обмена и несколько файлов', () => {
  async function uploadFiles(
    files: Array<{ name: string; content: string }>,
    template: CardTemplate = 'word',
  ): Promise<ReturnType<typeof render>> {
    const view = render(<CsvImport initialTemplate={template} />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, {
      target: {
        files: files.map(
          (file) =>
            new File([file.content], file.name, {
              type: file.name.endsWith('.tsv')
                ? 'text/tab-separated-values'
                : 'text/csv',
            }),
        ),
      },
    })
    await waitFor(() => {
      expect(screen.getByLabelText('data.template')).toBeTruthy()
    })
    return view
  }

  it('вставляет таблицу из буфера и разбирает кавычки с переводом строки', async () => {
    render(<CsvImport initialTemplate="word" />)
    const pasteField = screen.getByLabelText('data.pasteLabel')
    fireEvent.paste(pasteField, {
      clipboardData: {
        getData: () => 'front\tmeaning\n水\t"вода\nи лёд"\n火\tогонь\n',
      },
    })

    await waitFor(() => {
      expect(screen.getByLabelText('data.template')).toBeTruthy()
    })
    const next = await finishImport()
    expect(next.cards).toHaveLength(2)
    expect(next.cards[0]).toMatchObject({
      front: '水',
      meaning: 'вода\nи лёд',
    })
    expect(next.cards[1]).toMatchObject({
      front: '火',
      meaning: 'огонь',
    })
  })

  it('обрабатывает несколько файлов по очереди и показывает статусы', async () => {
    await uploadFiles([
      {
        name: 'first.csv',
        content: 'front,meaning\n水,вода\n火,огонь\n',
      },
      {
        name: 'second.csv',
        content: 'front,meaning\n木,дерево\n',
      },
    ])

    const queueText = () =>
      document.querySelector('.data-queue')?.textContent ?? ''
    expect(queueText()).toContain('first.csv')
    expect(queueText()).toContain('second.csv')
    expect(queueText()).toContain('data.queueStatusActive')
    expect(queueText()).toContain('data.queueStatusPending')
    expect(queueText()).toContain('data.rowsCount(2)')
    expect(queueText()).toContain('data.rowsCount(1)')

    const firstNext = await finishImport()
    expect(firstNext.cards.map((card) => card.front)).toEqual(['水', '火'])

    await waitFor(() => {
      expect(
        document.querySelector('.data-file-meta--mapping')?.textContent,
      ).toContain('second.csv')
    })
    expect(queueText()).toContain('data.queueStatusImported')
    expect(queueText()).toContain('data.queueStatusActive')

    const continueButton = screen.getByRole('button', {
      name: 'data.continue',
    }) as HTMLButtonElement
    await waitFor(
      () => {
        expect(continueButton.disabled).toBe(false)
      },
      { timeout: 10000 },
    )
    fireEvent.click(continueButton)
    await waitFor(() => expect(store.update).toHaveBeenCalledTimes(2))
    const secondUpdater = store.update.mock.calls[1][0] as (
      current: AppData,
    ) => AppData
    const secondNext = secondUpdater(store.data)
    expect(secondNext.cards.map((card) => card.front)).toEqual(['木'])

    await waitFor(() => {
      expect(screen.getByText('data.queueProgress(2,2)')).toBeTruthy()
    })
    expect(queueText()).toContain('data.queueStatusImported')

    fireEvent.click(screen.getByText('data.queueClear'))
    expect(screen.queryByText('data.queueTitle')).toBeNull()
  })

  it('сохраняет остальные файлы очереди при ошибке одного из них', async () => {
    await uploadFiles([
      { name: 'broken.txt', content: 'not a table' },
      { name: 'good.csv', content: 'front,meaning\n水,вода\n' },
    ])

    const queueText = document.querySelector('.data-queue')?.textContent ?? ''
    expect(queueText).toContain('broken.txt')
    expect(queueText).toContain('data.fileTypeError')
    expect(queueText).toContain('data.queueStatusError')
    expect(
      document.querySelector('.data-file-meta--mapping')?.textContent,
    ).toContain('good.csv')

    const next = await finishImport()
    expect(next.cards.map((card) => card.front)).toEqual(['水'])
  })

  it('позволяет изменить настройки отдельного файла и применить их ко всей очереди', async () => {
    await uploadFiles(
      [
        { name: 'first.csv', content: 'front,meaning\n水,вода\n' },
        { name: 'second.csv', content: 'front,meaning\n火,огонь\n' },
      ],
      'word',
    )

    chooseSelect(screen.getByLabelText('data.template'), 'verb')
    fireEvent.click(screen.getByText('data.queueOpen'))
    await waitFor(() => {
      expect(
        document.querySelector('.data-file-meta--mapping')?.textContent,
      ).toContain('second.csv')
    })
    expect(screen.getByLabelText('data.template').textContent).toContain('word')

    chooseSelect(screen.getByLabelText('data.template'), 'adjective')
    fireEvent.click(screen.getByText('data.queueApplyAll'))
    fireEvent.click(screen.getByText('data.queueOpen'))
    await waitFor(() => {
      expect(
        document.querySelector('.data-file-meta--mapping')?.textContent,
      ).toContain('first.csv')
    })
    expect(screen.getByLabelText('data.template').textContent).toContain(
      'adjective',
    )
  })
})

describe('CsvImport: формат CSV-экспорта', () => {
  it('возвращает слово с каной, кандзи и основными полями', async () => {
    const card = makeCard({
      template: 'word',
      front: '食べる',
      kanaForm: 'たべる',
      kanjiForm: '食べる',
      reading: 'taberu',
      meaning: 'есть',
      note: 'заметка',
      mnemonic: 'мнемоника',
      tags: ['глагол', 'N5'],
    })
    await uploadCsv(exportCardsToCsv([card]), 'word')

    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      template: 'word',
      front: '食べる',
      kanaForm: 'たべる',
      kanjiForm: '食べる',
      reading: 'taberu',
      meaning: 'есть',
      note: 'заметка',
      mnemonic: 'мнемоника',
      tags: ['глагол', 'N5'],
    })
  })

  it('возвращает кандзи с чтениями и типами', async () => {
    const card = makeCard({
      template: 'kanji',
      front: '水',
      meaning: 'вода',
      tags: ['N5'],
      readings: [
        { id: 'r1', kana: 'すい', transcription: 'sui', type: 'on' },
        { id: 'r2', kana: 'みず', transcription: 'mizu', type: 'kun' },
      ],
    })
    await uploadCsv(exportCardsToCsv([card]), 'kanji')

    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      template: 'kanji',
      front: '水',
      meaning: 'вода',
      tags: ['N5'],
    })
    expect(
      next.cards[0].readings.map((reading) => ({
        kana: reading.kana,
        transcription: reading.transcription,
        type: reading.type,
      })),
    ).toEqual([
      { kana: 'すい', transcription: 'sui', type: 'on' },
      { kana: 'みず', transcription: 'mizu', type: 'kun' },
    ])
  })

  it('возвращает фразу со всеми контекстными полями', async () => {
    const card = makeCard({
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
      tags: ['вежливость'],
    })
    await uploadCsv(exportCardsToCsv([card]), 'phrase')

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
      tags: ['вежливость'],
    })
  })

  it('возвращает глагол с классом, формами и наблюдёнными формами', async () => {
    const card = makeCard({
      template: 'verb',
      front: '書く',
      kanaForm: 'かく',
      kanjiForm: '書く',
      reading: 'kaku',
      meaning: 'писать',
      verbClass: 'godan',
      verbForms: { te: '書いて', ta: '書いた' },
      observedForms: ['書きます'],
    })
    await uploadCsv(exportCardsToCsv([card]), 'verb')

    const next = await finishImport()
    expect(next.cards[0]).toMatchObject({
      template: 'verb',
      front: '書く',
      kanaForm: 'かく',
      kanjiForm: '書く',
      verbClass: 'godan',
      verbForms: { te: '書いて', ta: '書いた' },
      observedForms: ['書きます'],
    })
  })
})
