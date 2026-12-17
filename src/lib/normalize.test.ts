import { describe, expect, it } from 'vitest'
import { normalizeData, normalizeImported } from './normalize'
import type { TrashEntry } from '../types'
import { makeCard, makeDeck, makeSrs } from '../test/factories'
import { DATA_VERSION } from './data-version'

const DAY = 86_400_000

describe('normalizeData: базовая структура', () => {
  it('на пустых данных создаёт стартовый набор', () => {
    const data = normalizeData(null)
    expect(data.version).toBe(DATA_VERSION)
    expect(data.decks.map((deck) => deck.id).sort()).toEqual(['hiragana', 'katakana'])
    expect(data.cards).toHaveLength(142)
    expect(data.trash).toEqual([])
    expect(data.studySets).toEqual([])
  })

  it('создаёт стартовый набор, если на входе не объект', () => {
    const data = normalizeData('мусор')
    expect(data.decks.map((deck) => deck.id).sort()).toEqual(['hiragana', 'katakana'])
  })

  it('всегда добавляет встроенные азбуки к пользовательским колодам', () => {
    const data = normalizeData({
      decks: [makeDeck({ id: 'custom', name: 'Своя' })],
      cards: [],
    })
    const ids = data.decks.map((deck) => deck.id)
    expect(ids).toContain('custom')
    expect(ids).toContain('hiragana')
    expect(ids).toContain('katakana')
  })
})

describe('normalizeData: тексты и истории', () => {
  it('читает истории, источник и привязку текста', () => {
    const data = normalizeData({
      stories: [{ id: 'story-1', title: ' История ', createdAt: 1 }],
      texts: [
        {
          id: 'text-1',
          title: 'Текст',
          body: 'はい。',
          source: ' https://example.com ',
          storyId: 'story-1',
          createdAt: 1,
        },
      ],
    })

    expect(data.stories).toEqual([
      { id: 'story-1', title: 'История', createdAt: 1 },
    ])
    expect(data.texts[0]).toMatchObject({
      id: 'text-1',
      source: 'https://example.com',
      storyId: 'story-1',
    })
  })

  it('сбрасывает ссылку на несуществующую историю', () => {
    const data = normalizeData({
      texts: [
        {
          id: 'text-1',
          title: 'Текст',
          body: 'はい。',
          storyId: 'missing',
          createdAt: 1,
        },
      ],
    })

    expect(data.texts[0].storyId).toBeUndefined()
  })

  it('читает текст из корзины', () => {
    const data = normalizeData({
      trash: [
        {
          kind: 'text',
          deletedAt: Date.now(),
          text: {
            id: 'text-1',
            title: 'Текст',
            body: 'はい。',
            createdAt: 1,
          },
        },
      ],
    })

    expect(data.trash).toHaveLength(1)
    expect(data.trash[0]).toMatchObject({
      kind: 'text',
      id: 'text-1',
      text: { title: 'Текст', body: 'はい。' },
    })
  })
})

describe('normalizeData: настройки', () => {
  it('ставит значения по умолчанию', () => {
    const settings = normalizeData({}).settings
    expect(settings.theme).toBe('system')
    expect(settings.newPerDay).toBe(10)
    expect(settings.sessionSize).toBe(0)
    expect(settings.trashRetentionDays).toBe(10)
    expect(settings.onboardingDone).toBe(true)
    expect(settings.tourDone).toBe(true)
    expect(settings.ttsAutoplay).toBe('off')
    expect(settings.duplicateAction).toBe('ask')
    expect(settings.studyScript).toBe('kanji')
    expect(settings.furigana).toBe('off')
    expect(settings.readingInput).toBe(false)
    expect(settings.srs).toMatchObject({
      preset: 'standard',
      againMinutes: 10,
      maxIntervalDays: 365,
    })
  })

  it('читает режим письменности и отбрасывает неизвестный', () => {
    expect(
      normalizeData({ settings: { studyScript: 'both' } }).settings.studyScript,
    ).toBe('both')
    expect(
      normalizeData({ settings: { furigana: 'button' } }).settings.furigana,
    ).toBe('button')
    expect(
      normalizeData({ settings: { furigana: 'always' } }).settings.furigana,
    ).toBe('always')
    expect(
      normalizeData({ settings: { furigana: 'oops' } }).settings.furigana,
    ).toBe('off')
    expect(
      normalizeData({ settings: { studyScript: 'hiragana' } }).settings
        .studyScript,
    ).toBe('kanji')
  })

  it('очищает лимиты системной колоды и ставит порядок по таблице', () => {
    const data = normalizeData({
      decks: [
        {
          id: 'hiragana',
          name: '',
          builtin: true,
          defaultTemplate: 'kana',
          settings: {
            newPerDay: 5,
            reviewLimit: 50,
            sessionSize: 10,
            sessionOrder: 'random',
            order: 'random',
            allowNew: false,
            studyMode: 'writing',
          },
        },
      ],
    })
    const deck = data.decks.find((item) => item.id === 'hiragana')
    expect(deck?.system).toBe(true)
    expect(deck?.settings).toMatchObject({
      newPerDay: null,
      reviewLimit: null,
      sessionSize: null,
      allowNew: true,
      studyMode: 'global',
      sessionOrder: 'random',
    })
  })

  it('не даёт системной кане остаться без порядка', () => {
    const data = normalizeData({
      decks: [
        {
          id: 'hiragana',
          name: '',
          builtin: true,
          defaultTemplate: 'kana',
        },
      ],
    })
    expect(
      data.decks.find((item) => item.id === 'hiragana')?.settings?.sessionOrder,
    ).toBe('deck')
  })

  it('разворачивает пресет интервалов и сохраняет свои значения', () => {
    expect(normalizeData({ settings: { srs: { preset: 'intensive' } } }).settings.srs).toMatchObject({
      preset: 'intensive',
      againMinutes: 5,
      maxIntervalDays: 180,
    })

    const custom = normalizeData({
      settings: {
        srs: {
          preset: 'custom',
          againMinutes: 15,
          hardHours: 8,
          goodHours: 20,
          easyDays: 4,
          maxIntervalDays: 500,
          growth: 'fast',
          hardGrowth: 'high',
          easyBonus: 'high',
        },
      },
    }).settings.srs
    expect(custom).toEqual({
      preset: 'custom',
      againMinutes: 15,
      hardHours: 8,
      goodHours: 20,
      easyDays: 4,
      maxIntervalDays: 500,
      growth: 'fast',
      hardGrowth: 'high',
      easyBonus: 'high',
    })
  })

  it('ограничивает интервалы SRS безопасными значениями', () => {
    const srs = normalizeData({
      settings: {
        srs: {
          preset: 'custom',
          againMinutes: 0,
          hardHours: 999,
          goodHours: 0,
          easyDays: 100,
          maxIntervalDays: 1,
          growth: 'oops',
          hardGrowth: 99,
          easyBonus: null,
        },
      },
    }).settings.srs

    expect(srs.againMinutes).toBe(1)
    expect(srs.hardHours).toBe(72)
    expect(srs.goodHours).toBe(1)
    expect(srs.easyDays).toBe(30)
    expect(srs.maxIntervalDays).toBe(30)
    expect(srs.growth).toBe('normal')
    expect(srs.hardGrowth).toBe('normal')
    expect(srs.easyBonus).toBe('normal')
  })

  it('включает тур для новой установки и не показывает его существующим данным', () => {
    expect(normalizeData(null).settings.tourDone).toBe(false)
    expect(normalizeData({ settings: { tourDone: false } }).settings.tourDone).toBe(false)
    expect(normalizeData({ settings: { tourDone: true } }).settings.tourDone).toBe(true)
  })

  it('по умолчанию показывает подчёркивания и запоминает выключение', () => {
    expect(normalizeData({ settings: {} }).settings.textUnderlines).toBe(true)
    expect(
      normalizeData({ settings: { textUnderlines: false } }).settings.textUnderlines,
    ).toBe(false)
    expect(normalizeData({ settings: {} }).settings.textGlossMarks).toBe(true)
    expect(
      normalizeData({ settings: { textGlossMarks: false } }).settings.textGlossMarks,
    ).toBe(false)
  })

  it('по умолчанию показывает формы на обороте и запоминает выключение', () => {
    const defaults = normalizeData({ settings: {} }).settings
    expect(defaults.studyShowVerbForms).toBe(true)
    expect(defaults.studyShowAdjectiveForms).toBe(true)

    const hidden = normalizeData({
      settings: { studyShowVerbForms: false, studyShowAdjectiveForms: false },
    }).settings
    expect(hidden.studyShowVerbForms).toBe(false)
    expect(hidden.studyShowAdjectiveForms).toBe(false)
  })

  it('нормализует настройку дубликатов', () => {
    expect(
      normalizeData({ settings: { duplicateAction: 'deny' } }).settings.duplicateAction,
    ).toBe('deny')
    expect(
      normalizeData({ settings: { duplicateAction: 'oops' } }).settings.duplicateAction,
    ).toBe('ask')
  })

  it('сохраняет выбранный режим автоплея', () => {    expect(normalizeData({ settings: { ttsAutoplay: 'reading' } }).settings.ttsAutoplay).toBe(
      'reading',
    )
    expect(normalizeData({ settings: { ttsAutoplay: 'always' } }).settings.ttsAutoplay).toBe(
      'always',
    )
  })

  it('ограничивает числовые значения разумными пределами', () => {    const settings = normalizeData({
      settings: {
        newPerDay: 999,
        dayStartHour: 99,
        ttsRate: 9,
        leechThreshold: 99,
        dailyReviewGoal: 0,
        sessionSize: 9999,
      },
    }).settings

    expect(settings.newPerDay).toBe(50)
    expect(settings.dayStartHour).toBe(12)
    expect(settings.ttsRate).toBe(1.5)
    expect(settings.leechThreshold).toBe(50)
    expect(settings.dailyReviewGoal).toBe(1)
    expect(settings.sessionSize).toBe(500)
  })

  it('понимает срок хранения корзины и «никогда»', () => {
    expect(normalizeData({ settings: { trashRetentionDays: 0 } }).settings.trashRetentionDays).toBe(0)
    expect(normalizeData({ settings: { trashRetentionDays: 4 } }).settings.trashRetentionDays).toBe(4)
    expect(normalizeData({ settings: { trashRetentionDays: 15 } }).settings.trashRetentionDays).toBe(10)
    expect(normalizeData({ settings: { trashRetentionDays: -3 } }).settings.trashRetentionDays).toBe(1)
  })

  it('отбрасывает неизвестные значения перечислений', () => {
    const settings = normalizeData({
      settings: {
        theme: 'neon',
        language: 'klingon',
        autoBackup: 'hourly',
        studyMode: 'fly',
        ttsAutoplay: 'sometimes',
      },
    }).settings
    expect(settings.theme).toBe('system')
    expect(settings.language).toBe('en')
    expect(settings.autoBackup).toBe('daily')
    expect(settings.studyMode).toBe('reading')
    expect(settings.ttsAutoplay).toBe('off')
  })

  it('читает тумблер ввода ответа', () => {
    expect(normalizeData({ settings: { readingInput: true } }).settings.readingInput).toBe(true)
    expect(normalizeData({ settings: { readingInput: 'да' } }).settings.readingInput).toBe(false)
  })
})

describe('normalizeData: история', () => {
  it('оставляет только корректные дни и сохраняет действия с карточками', () => {
    const history = normalizeData({
      history: {
        '2026-01-15': { reviews: 5, correct: 4, newCards: 2, ms: 1000, work: 3 },
        'не дата': { reviews: 99 },
        '2026-01-16': 'мусор',
      },
    }).history

    expect(Object.keys(history)).toEqual(['2026-01-15'])
    expect(history['2026-01-15'].work).toBe(3)
  })

  it('не сохраняет отрицательные и нулевые действия', () => {
    const history = normalizeData({
      history: { '2026-01-15': { reviews: 1, work: 0 } },
    }).history
    expect(history['2026-01-15'].work).toBeUndefined()
  })

  it('подтягивает общие счётчики до режима письма', () => {
    const history = normalizeData({
      history: {
        '2026-01-15': { reviews: 1, correct: 0, newCards: 0, ms: 100, writing: { reviews: 4, correct: 3, newCards: 2, ms: 500 } },
      },
    }).history['2026-01-15']

    expect(history.reviews).toBe(4)
    expect(history.correct).toBe(3)
    expect(history.newCards).toBe(2)
    expect(history.ms).toBe(500)
    expect(history.writing?.reviews).toBe(4)
  })

  it('сохраняет статистику ввода и подтягивает общие счётчики', () => {
    const history = normalizeData({
      history: {
        '2026-01-15': {
          reviews: 1,
          correct: 1,
          newCards: 0,
          ms: 100,
          input: { reviews: 3, correct: 2, newCards: 1, ms: 900 },
        },
      },
    }).history['2026-01-15']

    expect(history.reviews).toBe(3)
    expect(history.correct).toBe(2)
    expect(history.newCards).toBe(1)
    expect(history.ms).toBe(900)
    expect(history.input).toEqual({ reviews: 3, correct: 2, newCards: 1, ms: 900 })
  })
})

describe('normalizeData: карточки', () => {
  it('убирает карточки без обязательных полей и повторы', () => {
    const data = normalizeData({
      decks: [makeDeck({ id: 'custom' })],
      cards: [
        makeCard({ id: 'ok', deckId: 'custom' }),
        makeCard({ id: 'ok', deckId: 'custom', front: 'дубль' }),
        { id: 'no-front', deckId: 'custom' },
        makeCard({ id: 'no-deck', deckId: 'missing' }),
      ],
    })

    const customCards = data.cards.filter((card) => card.deckId === 'custom')
    expect(customCards).toHaveLength(1)
    expect(customCards[0].front).toBe('ひらがな')
  })

  it('проставляет письменность по тексту — миграция старых карточек', () => {
    const data = normalizeData({
      decks: [makeDeck({ id: 'custom' })],
      cards: [
        makeCard({ id: 'hira', deckId: 'custom', front: 'ひらがな' }),
        makeCard({ id: 'kata', deckId: 'custom', front: 'カタカナ' }),
        makeCard({ id: 'mixed', deckId: 'custom', front: 'ひらがなとカタカナ' }),
        makeCard({ id: 'kanji', deckId: 'custom', front: '食べる' }),
      ],
    })

    const byId = new Map(data.cards.map((card) => [card.id, card]))
    expect(byId.get('hira')?.script).toBe('hiragana')
    expect(byId.get('kata')?.script).toBe('katakana')
    expect(byId.get('mixed')?.script).toBe('mixed')
    expect(byId.get('kanji')?.script).toBeUndefined()
  })

  it('чистит необязательные поля', () => {
    const data = normalizeData({
      decks: [makeDeck({ id: 'custom' })],
      cards: [
        makeCard({
          id: 'card',
          deckId: 'custom',
          readings: [{ id: '', kana: '  ', transcription: '' }],
        }),
      ],
    })
    const card = data.cards.find((item) => item.id === 'card')
    expect(card?.readings).toEqual([])
  })

  it('сохраняет тип чтения и отбрасывает неизвестный', () => {
    const data = normalizeData({
      decks: [makeDeck({ id: 'custom' })],
      cards: [
        makeCard({
          id: 'kanji',
          deckId: 'custom',
          template: 'kanji',
          front: '調',
          readings: [
            { id: 'r1', kana: 'ちょう', transcription: 'chou', type: 'on' },
            {
              id: 'r2',
              kana: 'しらべる',
              transcription: 'shiraberu',
              type: 'bad' as never,
            },
          ],
        }),
      ],
    })
    const card = data.cards.find((item) => item.id === 'kanji')
    expect(card?.readings[0].type).toBe('on')
    expect(card?.readings[1].type).toBeUndefined()
  })

  it('сохраняет последнюю оценку карточки', () => {
    const data = normalizeData({
      decks: [makeDeck({ id: 'custom' })],
      cards: [
        makeCard({
          id: 'good',
          deckId: 'custom',
          srs: makeSrs({ introduced: true, lastRating: 'good' }),
        }),
        makeCard({
          id: 'bad',
          deckId: 'custom',
          front: 'い',
          srs: makeSrs({ introduced: true, lastRating: 'nonsense' as never }),
        }),
      ],
    })
    expect(data.cards.find((item) => item.id === 'good')?.srs.lastRating).toBe(
      'good',
    )
    expect(
      data.cards.find((item) => item.id === 'bad')?.srs.lastRating,
    ).toBeUndefined()
  })
})

describe('normalizeData: корзина', () => {
  it('раскладывает старые записи колод на отдельные карточки', () => {
    const now = Date.now()
    const trash: unknown[] = [
      {
        id: 'card-1',
        kind: 'card',
        deletedAt: now,
        card: makeCard({ id: 'card-1', deckId: 'custom' }),
      },
      {
        id: 'deck-1',
        kind: 'deck',
        deletedAt: now,
        deck: makeDeck({ id: 'deck-1' }),
        cards: [
          makeCard({ id: 'deck-card', deckId: 'deck-1' }),
          makeCard({ id: 'foreign', deckId: 'other' }),
        ],
      },
      { id: 'broken', kind: 'card', deletedAt: now },
      { id: 'unknown', kind: 'nope', deletedAt: now },
    ]

    const data = normalizeData({ trash })
    expect(data.trash).toHaveLength(2)
    expect(data.trash.map((entry) => entry.id).sort()).toEqual(['card-1', 'deck-card'])
    expect(data.trash.every((entry) => entry.kind === 'card')).toBe(true)
  })

  it('удаляет записи старше срока хранения', () => {
    const old = Date.now() - 20 * DAY
    const entry: TrashEntry = {
      id: 'card-1',
      kind: 'card',
      deletedAt: old,
      card: makeCard({ id: 'card-1' }),
    }

    expect(normalizeData({ trash: [entry] }).trash).toHaveLength(0)
    expect(
      normalizeData({ settings: { trashRetentionDays: 0 }, trash: [entry] }).trash,
    ).toHaveLength(1)
  })
})

describe('normalizeData: тексты', () => {
  it('читает тексты и отбрасывает пустые и повторяющиеся записи', () => {
    const data = normalizeData({
      texts: [
        { id: 'text-1', title: '  Заголовок ', body: ' 本文 ', createdAt: 5 },
        { id: 'empty-title', title: '   ', body: 'текст' },
        { id: 'empty-body', title: 'Заголовок', body: '   ' },
        { id: 'text-1', title: 'Повтор', body: 'другой' },
        { title: 'Без id', body: 'текст' },
        'мусор',
      ],
    })

    expect(data.texts).toHaveLength(2)
    expect(data.texts[0]).toMatchObject({
      id: 'text-1',
      title: 'Заголовок',
      body: ' 本文 ',
      createdAt: 5,
    })
    expect(data.texts[1].id).toMatch(/^text-/)
  })

  it('по умолчанию создаёт пустую библиотеку', () => {
    expect(normalizeData({}).texts).toEqual([])
  })

  it('читает переводы предложений и отбрасывает неверные границы', () => {
    const data = normalizeData({
      texts: [
        {
          id: 'text-1',
          title: 'Текст',
          body: 'はい。いいえ。',
          translations: [
            { start: 0, end: 3, text: ' Да. ' },
            { start: 3, end: 7, text: 'Нет.' },
            { start: 0, end: 3, text: 'Повтор' },
            { start: 2, end: 99, text: 'Ошибка' },
          ],
        },
      ],
    })

    expect(data.texts[0].translations).toEqual([
      { start: 0, end: 3, text: 'Да.' },
      { start: 3, end: 7, text: 'Нет.' },
    ])
  })

  it('читает пометки и отбрасывает пустые и повторяющиеся', () => {
    const data = normalizeData({
      texts: [
        {
          id: 'text-1',
          title: 'Текст',
          body: 'リョウとアキ。',
          glosses: [
            { term: ' リョ ', gloss: ' Рё ' },
            { term: 'リョ', gloss: 'Повтор' },
            { term: 'アキ', gloss: '   ' },
            { term: '', gloss: 'Пусто' },
            'мусор',
          ],
        },
      ],
    })

    expect(data.texts[0].glosses).toEqual([{ term: 'リョ', gloss: 'Рё' }])
  })

  it('сохраняет лемму и статью пометки, не склеивая омонимы', () => {
    const data = normalizeData({
      texts: [
        {
          id: 'text-1',
          title: 'Текст',
          body: 'はし。',
          glosses: [
            {
              term: 'はし',
              gloss: 'мост',
              lemma: '橋',
              pos: '名詞',
              entryId: 1237410,
              variantIds: [1237410],
              kinds: ['noun'],
            },
            {
              term: 'はし',
              gloss: 'палочки',
              lemma: '箸',
              pos: '名詞',
              entryId: 1476410,
              variantIds: [1476410],
              kinds: ['noun'],
            },
            {
              term: 'はし',
              gloss: 'дубль',
              lemma: '箸',
              pos: '名詞',
              entryId: 1476410,
              variantIds: [1476410],
              kinds: ['noun'],
            },
          ],
        },
      ],
    })

    expect(data.texts[0].glosses).toEqual([
      {
        term: 'はし',
        gloss: 'мост',
        lemma: '橋',
        pos: '名詞',
        entryId: 1237410,
        variantIds: [1237410],
        kinds: ['noun'],
      },
      {
        term: 'はし',
        gloss: 'палочки',
        lemma: '箸',
        pos: '名詞',
        entryId: 1476410,
        variantIds: [1476410],
        kinds: ['noun'],
      },
    ])
  })
})

describe('normalizeData: шаблоны карточек', () => {
  it('переносит старые типы колод в шаблоны', () => {
    const data = normalizeData({
      decks: [
        { id: 'hiragana', name: '', builtin: true, kind: 'kana' },
        { id: 'custom', name: 'Слова', builtin: false, kind: 'kana' },
        { id: 'kanji', name: 'Кандзи', builtin: true, kind: 'kanji' },
      ],
      cards: [
        { id: 'hira-card', deckId: 'hiragana', front: 'あ' },
        { id: 'word-card', deckId: 'custom', front: 'ねこ' },
        { id: 'kanji-card', deckId: 'kanji', front: '猫' },
        {
          id: 'explicit-card',
          deckId: 'custom',
          front: '食べる',
          template: 'verb',
        },
      ],
    })

    expect(data.decks.find((deck) => deck.id === 'hiragana')?.defaultTemplate).toBe(
      'kana',
    )
    expect(data.decks.find((deck) => deck.id === 'hiragana')?.system).toBe(true)
    expect(data.decks.find((deck) => deck.id === 'custom')?.defaultTemplate).toBe(
      'word',
    )
    expect(data.decks.find((deck) => deck.id === 'kanji')?.defaultTemplate).toBe(
      'kanji',
    )
    expect(data.cards.find((card) => card.id === 'hira-card')?.template).toBe('kana')
    expect(data.cards.find((card) => card.id === 'word-card')?.template).toBe('word')
    expect(data.cards.find((card) => card.id === 'word-card')?.kanaForm).toBe('ねこ')
    expect(data.cards.find((card) => card.id === 'kanji-card')?.template).toBe('kanji')
    expect(data.cards.find((card) => card.id === 'explicit-card')?.template).toBe(
      'verb',
    )
    expect(data.cards.find((card) => card.id === 'explicit-card')?.kanjiForm).toBe(
      '食べる',
    )
  })

  it('сохраняет кана- и кандзи-формы, не угадывая лишнее', () => {
    const data = normalizeData({
      decks: [{ id: 'words', name: 'Слова', defaultTemplate: 'word' }],
      cards: [
        { id: 'kana-card', deckId: 'words', template: 'word', front: 'びょうき' },
        { id: 'kanji-card', deckId: 'words', template: 'word', front: '病気' },
        {
          id: 'both-card',
          deckId: 'words',
          template: 'word',
          front: '病気',
          kanaForm: 'びょうき',
          kanjiForm: '病気',
        },
        { id: 'verb-card', deckId: 'words', template: 'verb', front: '食べる' },
      ],
    })

    expect(data.cards.find((card) => card.id === 'kana-card')?.kanaForm).toBe(
      'びょうき',
    )
    expect(data.cards.find((card) => card.id === 'kana-card')?.kanjiForm).toBeUndefined()
    expect(data.cards.find((card) => card.id === 'kanji-card')?.kanjiForm).toBe('病気')
    expect(data.cards.find((card) => card.id === 'kanji-card')?.kanaForm).toBeUndefined()
    expect(data.cards.find((card) => card.id === 'both-card')?.kanaForm).toBe('びょうき')
    expect(data.cards.find((card) => card.id === 'both-card')?.kanjiForm).toBe('病気')
    expect(data.cards.find((card) => card.id === 'verb-card')?.kanjiForm).toBe('食べる')
  })

  it('объединяет старые кана-колоды в слова', () => {
    const cutoff = Date.parse('2026-12-02T00:00:00+03:00')
    const data = normalizeData({
      settings: { trashRetentionDays: 10 },
      decks: [
        {
          id: 'old',
          name: 'Старая',
          builtin: false,
          defaultTemplate: 'word',
          createdAt: 1,
        },
        {
          id: 'new',
          name: 'Новая',
          builtin: false,
          defaultTemplate: 'word',
          createdAt: cutoff + 60_000,
        },
      ],
      cards: [
        {
          id: 'old-card',
          deckId: 'old',
          template: 'word',
          front: 'ねこ',
          createdAt: 1,
        },
        {
          id: 'new-card',
          deckId: 'new',
          template: 'word',
          front: 'いぬ',
          createdAt: cutoff + 60_000,
        },
      ],
      trash: [
        {
          id: 'trash-card',
          kind: 'card',
          deletedAt: Date.now(),
          card: {
            id: 'trash-card',
            deckId: 'old',
            template: 'word',
            front: 'とり',
            createdAt: 1,
          },
        },
      ],
    })

    expect(data.settings.cardTemplateMigration).toBe(1)
    expect(data.decks.find((deck) => deck.id === 'old')?.defaultTemplate).toBe('word')
    expect(data.decks.find((deck) => deck.id === 'new')?.defaultTemplate).toBe('word')
    expect(data.cards.find((card) => card.id === 'old-card')?.template).toBe('word')
    expect(data.cards.find((card) => card.id === 'old-card')?.kanaForm).toBe('ねこ')
    expect(data.cards.find((card) => card.id === 'new-card')?.template).toBe('word')
    expect(data.cards.find((card) => card.id === 'new-card')?.kanaForm).toBe('いぬ')
    expect(data.trash[0].kind === 'card' && data.trash[0].card.template).toBe('word')
    expect(data.trash[0].kind === 'card' && data.trash[0].card.kanaForm).toBe('とり')
  })

  it('не повторяет миграцию после первого запуска', () => {
    const data = normalizeData({
      settings: { cardTemplateMigration: 1 },
      decks: [
        {
          id: 'word-deck',
          name: 'Слова',
          builtin: false,
          defaultTemplate: 'word',
          createdAt: 1,
        },
      ],
      cards: [
        {
          id: 'word-card',
          deckId: 'word-deck',
          template: 'word',
          front: 'ねこ',
          createdAt: 1,
        },
      ],
    })

    expect(
      data.decks.find((deck) => deck.id === 'word-deck')?.defaultTemplate,
    ).toBe('word')
    expect(
      data.cards.find((card) => card.id === 'word-card')?.template,
    ).toBe('word')
  })

  it('сохраняет класс и ручные формы глагола', () => {
    const data = normalizeData({
      decks: [{ id: 'verbs', name: 'Глаголы', defaultTemplate: 'verb' }],
      cards: [
        {
          id: 'verb-card',
          deckId: 'verbs',
          front: '行く',
          template: 'verb',
          verbClass: 'godan',
          verbForms: { te: '行って', bad: 'мусор' },
        },
      ],
    })

    expect(data.cards[0].verbClass).toBe('godan')
    expect(data.cards[0].verbForms).toEqual({ te: '行って' })
  })

  it('сохраняет тип и ручные формы прилагательного', () => {
    const data = normalizeData({
      decks: [
        { id: 'adjectives', name: 'Прилагательные', defaultTemplate: 'adjective' },
      ],
      cards: [
        {
          id: 'adjective-card',
          deckId: 'adjectives',
          front: '静か',
          template: 'adjective',
          adjectiveClass: 'na',
          adjectiveForms: { past: '静かだった', bad: 'мусор' },
        },
      ],
    })

    expect(data.cards[0].adjectiveClass).toBe('na')
    expect(data.cards[0].adjectiveForms).toEqual({ past: '静かだった' })
  })

  it('сохраняет встреченные формы без дублей', () => {
    const data = normalizeData({
      decks: [{ id: 'verbs', name: 'Глаголы', defaultTemplate: 'verb' }],
      cards: [
        {
          id: 'verb-card',
          deckId: 'verbs',
          front: '食べる',
          template: 'verb',
          observedForms: ['食べさせられた', ' 食べさせられた ', ''],
        },
      ],
    })

    expect(data.cards[0].observedForms).toEqual(['食べさせられた'])
  })
})

describe('normalizeData: свои наборы', () => {
  it('сохраняет письменность и сбрасывает её для кандзи', () => {
    const data = normalizeData({
      studySets: [
        {
          id: 'kana',
          name: 'Хирагана',
          options: { script: 'hiragana', kind: 'kana' },
        },
        {
          id: 'kanji',
          name: 'Кандзи',
          options: { script: 'katakana', kind: 'kanji' },
        },
      ],
    })

    const byId = new Map(data.studySets.map((set) => [set.id, set]))
    expect(byId.get('kana')?.options.script).toBe('hiragana')
    expect(byId.get('kanji')?.options.script).toBeUndefined()
  })

  it('отбрасывает наборы без названия и с некорректными опциями', () => {
    const data = normalizeData({
      studySets: [
        { id: 'empty', name: '   ', options: {} },
        {
          id: 'ok',
          name: 'Норм',
          options: { kind: 'nope', status: 'nope', limit: -10 },
        },
      ],
    })

    expect(data.studySets).toHaveLength(1)
    const options = data.studySets[0].options
    expect(options.kind).toBe('all')
    expect(options.status).toBe('all')
    expect(options.limit).toBe(0)
    expect(options.knownCharsOnly).toBeUndefined()
  })

  it('сохраняет фильтр изученных знаков', () => {
    const data = normalizeData({
      studySets: [
        {
          id: 'known',
          name: 'Знакомые',
          options: { knownCharsOnly: true },
        },
      ],
    })

    expect(data.studySets[0].options.knownCharsOnly).toBe(true)
  })
})

describe('normalizeImported', () => {
  it('не подмешивает встроенные азбуки', () => {
    const imported = normalizeImported({
      decks: [makeDeck({ id: 'custom' })],
      cards: [makeCard({ id: 'card', deckId: 'custom' })],
    })
    expect(imported.decks.map((deck) => deck.id)).toEqual(['custom'])
    expect(imported.cards.map((card) => card.id)).toEqual(['card'])
  })

  it('убирает карточки без колоды и дубли', () => {
    const imported = normalizeImported({
      decks: [makeDeck({ id: 'custom' })],
      cards: [
        makeCard({ id: 'a', deckId: 'custom' }),
        makeCard({ id: 'a', deckId: 'custom' }),
        makeCard({ id: 'b', deckId: 'missing' }),
      ],
    })
    expect(imported.cards.map((card) => card.id)).toEqual(['a'])
  })

  it('переносит кана-колоду из резервной копии в слова', () => {
    const imported = normalizeImported({
      decks: [
        makeDeck({ id: 'kana-deck', builtin: false, defaultTemplate: 'kana' }),
      ],
      cards: [
        makeCard({
          id: 'kana-card',
          deckId: 'kana-deck',
          template: 'kana',
          front: 'ねこ',
        }),
      ],
    })
    expect(imported.decks[0].defaultTemplate).toBe('word')
    expect(imported.cards[0].template).toBe('word')
    expect(imported.cards[0].kanaForm).toBe('ねこ')
  })
})

describe('normalizeData: карточки-фразы', () => {
  it('сохраняет контекстные поля и очищает формы слова', () => {
    const data = normalizeData({
      decks: [makeDeck({ id: 'custom', name: 'Custom' })],
      cards: [
        {
          id: 'phrase-1',
          deckId: 'custom',
          template: 'phrase',
          front: 'お疲れ様です',
          kanaForm: 'おつかれさまです',
          kanjiForm: 'お疲れ様です',
          reading: 'otsukaresama desu',
          meaning: 'Спасибо за работу',
          literal: 'Вы, должно быть, устали',
          situation: 'Когда коллега уходит',
          expectedResponse: 'こちらこそ',
          politeness: 'polite',
          note: 'Формула вежливости',
        },
      ],
    })
    const card = data.cards.find((item) => item.id === 'phrase-1')
    expect(card).toMatchObject({
      template: 'phrase',
      front: 'お疲れ様です',
      literal: 'Вы, должно быть, устали',
      situation: 'Когда коллега уходит',
      expectedResponse: 'こちらこそ',
      politeness: 'polite',
    })
    expect(card?.kanaForm).toBeUndefined()
    expect(card?.kanjiForm).toBeUndefined()
  })

  it('сохраняет источник фразы из текста и отбрасывает неполный', () => {
    const data = normalizeData({
      decks: [makeDeck({ id: 'custom', name: 'Custom' })],
      cards: [
        {
          id: 'phrase-origin',
          deckId: 'custom',
          template: 'phrase',
          front: 'お疲れ様です。',
          origin: {
            textId: 'text-1',
            textTitle: 'Урок',
            textSource: 'https://example.com',
            quote: 'お疲れ様です。',
            start: 10,
            end: 17,
            sentence: 'お疲れ様です。',
            sentenceStart: 10,
            sentenceEnd: 17,
          },
        },
        {
          id: 'phrase-broken-origin',
          deckId: 'custom',
          template: 'phrase',
          front: 'やあ',
          origin: { textTitle: 'Без текста', quote: 'やあ' },
        },
      ],
    })

    expect(
      data.cards.find((item) => item.id === 'phrase-origin')?.origin,
    ).toEqual({
      textId: 'text-1',
      textTitle: 'Урок',
      textSource: 'https://example.com',
      quote: 'お疲れ様です。',
      start: 10,
      end: 17,
      sentence: 'お疲れ様です。',
      sentenceStart: 10,
      sentenceEnd: 17,
    })
    expect(
      data.cards.find((item) => item.id === 'phrase-broken-origin')?.origin,
    ).toBeUndefined()
  })

  it('игнорирует неизвестную вежливость фразы', () => {
    const data = normalizeData({
      decks: [makeDeck({ id: 'custom', name: 'Custom' })],
      cards: [
        {
          id: 'phrase-2',
          deckId: 'custom',
          template: 'phrase',
          front: 'やあ',
          politeness: 'weird',
        },
      ],
    })
    expect(
      data.cards.find((item) => item.id === 'phrase-2')?.politeness,
    ).toBeUndefined()
  })
})
