import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import type { Card, CardExample, CardReading, CardTemplate, Deck } from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { deckTitle, isProtectedDeck } from '../lib/content'
import { cardTemplateName } from '../lib/card-templates'
import { CARD_TEMPLATES } from '../lib/card-templates'
import { freshSrs } from '../lib/srs'
import { detectKanaScript } from '../lib/kana-script'
import { uid } from '../lib/utils'
import { toCyrillic } from '../lib/cyrillic'
import { suggestReading } from '../lib/romaji'
import { toRomaji } from 'wanakana'
import {
  detectDelimiter,
  parseDelimited,
  readDelimitedFile,
  type Delimiter,
} from '../lib/delimited'
import { Icon } from './Icon'
import { Select } from './Select'

type ImportField =
  | 'front'
  | 'reading'
  | 'meaning'
  | 'note'
  | 'tags'
  | 'jlpt'
  | 'frequency'
  | 'readingKana'
  | 'readingTranscription'
  | 'exampleText'
  | 'exampleTranscription'
  | 'exampleTranslation'

interface FieldDef {
  key: ImportField
  labelKey: string
  required?: boolean
}

const KANA_FIELDS: FieldDef[] = [
  { key: 'front', labelKey: 'data.fieldFrontKana', required: true },
  { key: 'reading', labelKey: 'data.fieldReading' },
  { key: 'meaning', labelKey: 'data.fieldMeaning', required: true },
  { key: 'note', labelKey: 'data.fieldNote' },
  { key: 'tags', labelKey: 'data.fieldTags' },
  { key: 'jlpt', labelKey: 'data.fieldJlpt' },
  { key: 'frequency', labelKey: 'data.fieldFrequency' },
]

const KANJI_FIELDS: FieldDef[] = [
  { key: 'front', labelKey: 'data.fieldFrontKanji', required: true },
  { key: 'meaning', labelKey: 'data.fieldMeaning', required: true },
  { key: 'readingKana', labelKey: 'data.fieldReadingKana' },
  { key: 'readingTranscription', labelKey: 'data.fieldReadingTranscription' },
  { key: 'exampleText', labelKey: 'data.fieldExampleText' },
  { key: 'exampleTranscription', labelKey: 'data.fieldExampleTranscription' },
  { key: 'exampleTranslation', labelKey: 'data.fieldExampleTranslation' },
  { key: 'note', labelKey: 'data.fieldNote' },
  { key: 'tags', labelKey: 'data.fieldTags' },
  { key: 'jlpt', labelKey: 'data.fieldJlpt' },
  { key: 'frequency', labelKey: 'data.fieldFrequency' },
]

const WORD_FIELDS: FieldDef[] = [
  { key: 'front', labelKey: 'data.fieldFrontWord', required: true },
  { key: 'reading', labelKey: 'data.fieldReading' },
  { key: 'meaning', labelKey: 'data.fieldMeaning', required: true },
  { key: 'note', labelKey: 'data.fieldNote' },
  { key: 'tags', labelKey: 'data.fieldTags' },
  { key: 'jlpt', labelKey: 'data.fieldJlpt' },
  { key: 'frequency', labelKey: 'data.fieldFrequency' },
]

const ACCENTS: Record<CardTemplate, string> = {
  kana: '#E1523D',
  kanji: '#4A5FC1',
  word: '#3F7D62',
  verb: '#B06A2E',
  adjective: '#8A5FA8',
}

type DuplicateAction = 'skip' | 'update' | 'add'

interface PreviewRow {
  index: number
  card: Card | null
  duplicate?: Card
  duplicateBy?: 'front' | 'reading'
}

const PREVIEW_ROWS = 8

function parseTags(value: string): string[] {
  return [...new Set(value.split(/[,;|]/).map((item) => item.trim()).filter(Boolean))]
}

function parseJlpt(value: string): number | undefined {
  const match = value.trim().match(/^(?:JLPT\s*)?(?:N\s*)?([1-5])$/i)
  return match ? Number(match[1]) : undefined
}

function parseFrequency(value: string): number | undefined {
  const digits = value.replace(/[^\d]/g, '')
  if (!digits) return undefined
  const frequency = Number(digits)
  return Number.isFinite(frequency) && frequency > 0 ? frequency : undefined
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

export function CsvImport({ initialTemplate }: { initialTemplate: CardTemplate }) {
  const { data, update, trackWork } = useStore()
  const { t } = useI18n()
  const fileRef = useRef<HTMLInputElement>(null)
  const newDeckRef = useRef<HTMLInputElement>(null)

  const [template, setTemplate] = useState<CardTemplate>(initialTemplate)
  const [file, setFile] = useState<{ name: string; text: string } | null>(null)
  const [delimiterMode, setDelimiterMode] = useState<'auto' | Delimiter>('auto')
  const [hasHeader, setHasHeader] = useState(true)
  const [mapping, setMapping] = useState<Partial<Record<ImportField, number>>>({})
  const [targetMode, setTargetMode] = useState<'new' | 'existing'>('new')
  const [targetDeckId, setTargetDeckId] = useState('')
  const [newDeckName, setNewDeckName] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [duplicateMode, setDuplicateMode] = useState<DuplicateAction>('skip')
  const [rowActions, setRowActions] = useState<Record<number, DuplicateAction>>({})

  const fields =
    template === 'kanji'
      ? KANJI_FIELDS
      : template === 'kana'
        ? KANA_FIELDS
        : WORD_FIELDS
  const existingDecks = useMemo(
    () =>
      data.decks
        .filter((deck) => !isProtectedDeck(deck))
        .sort(
          (a, b) =>
            Number(b.defaultTemplate === template) -
            Number(a.defaultTemplate === template),
        ),
    [data.decks, template],
  )

  const delimiter = useMemo<Delimiter>(() => {
    if (!file) return ','
    return delimiterMode === 'auto' ? detectDelimiter(file.text) : delimiterMode
  }, [file, delimiterMode])

  const table = useMemo(() => {
    if (!file) return { rows: [] as string[][], columns: [] as { index: number; label: string; sample: string }[] }

    const rows = parseDelimited(file.text, delimiter).filter((row) =>
      row.some((cell) => cell.trim() !== ''),
    )
    if (!rows.length) return { rows: [] as string[][], columns: [] as { index: number; label: string; sample: string }[] }

    const width = Math.max(...rows.map((row) => row.length))
    const header = hasHeader ? rows[0] : []
    const dataRows = hasHeader ? rows.slice(1) : rows
    const columns = Array.from({ length: width }, (_, index) => {
      const label =
        (hasHeader ? header[index]?.trim() : '') || t('data.column', { n: index + 1 })
      const sample = dataRows[0]?.[index]?.trim() ?? ''
      return { index, label: truncate(label, 42), sample: truncate(sample, 42) }
    })

    return { rows: dataRows, columns }
  }, [file, delimiter, hasHeader, t])

  useEffect(() => {
    if (targetMode !== 'existing') return
    if (!existingDecks.length) {
      setTargetMode('new')
      setTargetDeckId('')
      return
    }
    if (!existingDecks.some((deck) => deck.id === targetDeckId)) {
      setTargetDeckId(existingDecks[0].id)
    }
  }, [existingDecks, targetDeckId, targetMode])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4500)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    setDuplicateMode('skip')
    setRowActions({})
  }, [file, delimiterMode, hasHeader, mapping, targetMode, targetDeckId])

  const title =
    template === 'kana'
      ? t('data.kanaTitle')
      : template === 'kanji'
        ? t('data.kanjiTitle')
        : cardTemplateName(t, template)
  const subtitle =
    template === 'kana'
      ? t('data.kanaSub')
      : template === 'kanji'
        ? t('data.kanjiSub')
        : t('data.wordSub')

  const scrollToTop = () => {
    window.requestAnimationFrame(() => {
      document.querySelector('.main')?.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0]
    event.target.value = ''
    if (!selected) return

    setError(null)
    setNotice(null)

    const extension = selected.name.split('.').pop()?.toLowerCase()
    if (extension !== 'csv' && extension !== 'tsv') {
      setError(t('data.fileTypeError'))
      return
    }

    try {
      const text = await readDelimitedFile(selected)
      if (!text.trim()) {
        setError(t('data.fileEmpty'))
        return
      }

      setFile({ name: selected.name, text })
      setDelimiterMode('auto')
      setHasHeader(true)
      setMapping({})
      setTargetMode('new')
      setTargetDeckId('')
      setNewDeckName(
        selected.name.replace(/\.[^.]+$/, '').trim() || t('data.untitledDeck'),
      )
      scrollToTop()
    } catch {
      setError(t('data.fileReadError'))
    }
  }

  const reset = () => {
    setFile(null)
    setMapping({})
    setError(null)
    scrollToTop()
  }

  const setFieldMapping = (key: ImportField, value: string) => {
    setMapping((current) => {
      const next = { ...current }
      if (value === '') delete next[key]
      else next[key] = Number(value)
      return next
    })
  }

  const requiredFields = fields.filter((field) => field.required)
  const requiredMapped = requiredFields.every(
    (field) =>
      mapping[field.key] !== undefined &&
      (mapping[field.key] as number) >= 0 &&
      (mapping[field.key] as number) < table.columns.length,
  )
  const targetValid =
    targetMode === 'new'
      ? newDeckName.trim().length > 0
      : existingDecks.some((deck) => deck.id === targetDeckId)
  const canContinue =
    Boolean(file) && table.rows.length > 0 && requiredMapped && targetValid && !busy

  const cell = (row: string[], key: ImportField): string => {
    const index = mapping[key]
    return index === undefined ? '' : (row[index] ?? '').trim()
  }

  /** Превращает строку таблицы в карточку; null — строку нельзя импортировать. */
  const buildCard = (
    row: string[],
    deckId: string,
    order: number,
    createdAt: number,
  ): Card | null => {
    const front = cell(row, 'front')
    if (!front) return null

    if (template !== 'kanji') {
      return {
        id: uid('card'),
        deckId,
        template,
        front,
        reading: cell(row, 'reading') || suggestReading(front),
        meaning: cell(row, 'meaning'),
        note: cell(row, 'note'),
        mnemonic: '',
        tags: parseTags(cell(row, 'tags')),
        jlpt: parseJlpt(cell(row, 'jlpt')),
        frequency: parseFrequency(cell(row, 'frequency')),
        readings: [],
        examples: [],
        group: 'custom',
        script: detectKanaScript(front) ?? undefined,
        order,
        srs: freshSrs(),
        createdAt,
      }
    }

    const readingKana = cell(row, 'readingKana')
    const transcriptionCell = cell(row, 'readingTranscription')
    const transcription =
      transcriptionCell ||
      (readingKana
        ? data.settings.defaultTranscription === 'cyrillic'
          ? toCyrillic(readingKana)
          : toRomaji(readingKana).toLowerCase()
        : '')
    const readings: CardReading[] =
      readingKana || transcription
        ? [{ id: uid('reading'), kana: readingKana, transcription }]
        : []

    const exampleText = cell(row, 'exampleText')
    const exampleTranscription = cell(row, 'exampleTranscription')
    const exampleTranslation = cell(row, 'exampleTranslation')
    const examples: CardExample[] =
      exampleText || exampleTranscription || exampleTranslation
        ? [
            {
              id: uid('example'),
              text: exampleText,
              transcription: exampleTranscription,
              translation: exampleTranslation,
            },
          ]
        : []

    const meaning = cell(row, 'meaning')
    if (!meaning && !readings.length) return null

    return {
      id: uid('card'),
      deckId,
      template,
      front,
      reading: '',
      meaning,
      note: cell(row, 'note'),
      mnemonic: '',
      tags: parseTags(cell(row, 'tags')),
      jlpt: parseJlpt(cell(row, 'jlpt')),
      frequency: parseFrequency(cell(row, 'frequency')),
      readings,
      examples,
      group: 'custom',
      script: detectKanaScript(front) ?? undefined,
      order,
      srs: freshSrs(),
      createdAt,
    }
  }

  /** Все варианты чтения карточки для поиска возможных дублей. */
  const readingValues = (card: Card): string[] =>
    [card.reading, ...card.readings.flatMap((item) => [item.kana, item.transcription])]
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean)

  /** Карточки выбранной колоды, с которыми сравниваем импорт. */
  const existingCards = useMemo(() => {
    if (targetMode !== 'existing') return []
    return data.cards.filter((card) => card.deckId === targetDeckId)
  }, [data.cards, targetDeckId, targetMode])

  /**
   * Предпросмотр строк и поиск дублей.
   * Совпадение по слову надёжнее, по чтению — возможный дубль (омофоны),
   * поэтому пользователь всегда может выбрать «Добавить».
   */
  const rowInfos = useMemo<PreviewRow[]>(() => {
    const stamp = Date.now()
    return table.rows.map((row, index) => {
      const card = buildCard(row, 'preview', index + 1, stamp + index)
      if (!card) return { index, card: null }

      let duplicate: Card | undefined
      let duplicateBy: 'front' | 'reading' | undefined
      const front = card.front.trim().toLowerCase()
      for (const existing of existingCards) {
        if (existing.front.trim().toLowerCase() === front) {
          duplicate = existing
          duplicateBy = 'front'
          break
        }
      }
      if (!duplicate) {
        const values = new Set(readingValues(card))
        if (values.size) {
          duplicate = existingCards.find((existing) =>
            readingValues(existing).some((value) => values.has(value)),
          )
          if (duplicate) duplicateBy = 'reading'
        }
      }

      return { index, card, duplicate, duplicateBy }
    })
    // buildCard uses the current mapping and settings; keep them in the deps.
  }, [existingCards, mapping, template, table.rows, data.settings.defaultTranscription])

  const actionFor = (info: PreviewRow): DuplicateAction => {
    if (!info.card) return 'skip'
    if (!info.duplicate) return 'add'
    return rowActions[info.index] ?? duplicateMode
  }

  const previewRows = rowInfos.slice(0, PREVIEW_ROWS)
  const duplicateCount = rowInfos.filter((info) => info.duplicate).length
  const previewReading = (card: Card) =>
    template !== 'kanji'
      ? card.reading
      : card.readings
          .map((item) => item.kana)
          .filter(Boolean)
          .join('、')

  /**
   * Применяет предпросмотр: добавляет новые карточки, обновляет выбранные
   * дубли и пропускает остальные. При обновлении сохраняются SRS и ID.
   */
  const importCards = () => {
    if (!canContinue || !file) return

    setBusy(true)
    setError(null)
    setNotice(null)

    const now = Date.now()
    const existingDeck =
      targetMode === 'existing'
        ? existingDecks.find((deck) => deck.id === targetDeckId)
        : undefined
    const deckId = existingDeck?.id ?? uid('deck')
    const newDeck: Deck | null =
      targetMode === 'new'
        ? {
            id: deckId,
            name: newDeckName.trim(),
            nameJp: '',
            description: '',
            accent: ACCENTS[template],
            builtin: false,
            defaultTemplate: template,
            createdAt: now,
          }
        : null
    const startOrder =
      Math.max(
        0,
        ...data.cards
          .filter((card) => card.deckId === deckId)
          .map((card) => card.order),
      ) + 1
    let order = startOrder
    let skipped = 0
    const added: Card[] = []
    const updates = new Map<string, Card>()
    const mapped = (key: ImportField) => mapping[key] !== undefined

    rowInfos.forEach((info) => {
      if (!info.card) {
        skipped += 1
        return
      }
      const action = actionFor(info)
      if (action === 'skip') {
        skipped += 1
        return
      }

      const draft = buildCard(
        table.rows[info.index],
        deckId,
        order,
        now + info.index,
      )
      if (!draft) {
        skipped += 1
        return
      }

      if (action === 'update' && info.duplicate) {
        const existing = info.duplicate
        const next: Card = {
          ...existing,
          template: draft.template,
          front: draft.front,
          meaning: draft.meaning,
          script: draft.script,
          id: existing.id,
          deckId: existing.deckId,
          order: existing.order,
          createdAt: existing.createdAt,
          srs: existing.srs,
          suspended: existing.suspended,
          group: existing.group,
          mnemonic: existing.mnemonic,
        }
        if (template !== 'kanji') {
          if (mapped('reading')) next.reading = draft.reading
        } else {
          if (mapped('readingKana') || mapped('readingTranscription')) {
            next.readings = draft.readings
          }
          if (
            mapped('exampleText') ||
            mapped('exampleTranscription') ||
            mapped('exampleTranslation')
          ) {
            next.examples = draft.examples
          }
        }
        if (mapped('note')) next.note = draft.note
        if (mapped('tags')) next.tags = draft.tags
        if (mapped('jlpt')) next.jlpt = draft.jlpt
        if (mapped('frequency')) next.frequency = draft.frequency
        updates.set(existing.id, next)
        return
      }

      added.push({
        ...draft,
        id: uid('card'),
        deckId,
        order: order++,
        createdAt: now + info.index,
        srs: freshSrs(),
      })
    })

    if (!added.length && updates.size === 0) {
      setError(t('data.importNoCards'))
      setBusy(false)
      return
    }

    update((current) => ({
      ...current,
      decks:
        newDeck && added.length ? [...current.decks, newDeck] : current.decks,
      cards: [
        ...current.cards.map((card) => updates.get(card.id) ?? card),
        ...added,
      ],
    }))
    trackWork()

    setNotice(
      t('data.importResult', {
        added: added.length,
        updated: updates.size,
        skipped,
      }),
    )
    setFile(null)
    setMapping({})
    setRowActions({})
    setBusy(false)
  }

  const hiddenInput = (
    <input
      ref={fileRef}
      type="file"
      accept=".csv,.tsv,text/csv,text/tab-separated-values"
      hidden
      onChange={(event) => void handleFile(event)}
    />
  )

  if (!file) {
    return (
      <>
        {hiddenInput}
        <section className="panel data-import-panel">
          <div className="panel-head">
            <div>
              <h2>{title}</h2>
              <p>{subtitle}</p>
            </div>
          </div>

          <div className="data-file-picker">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => fileRef.current?.click()}
            >
              <Icon name="upload" size={17} />
              {t('data.chooseFile')}
            </button>
            <span className="hint">{t('data.fileHint')}</span>
          </div>

          <div className="field">
            <label htmlFor="import-template">{t('data.template')}</label>
            <Select
              id="import-template"
              value={template}
              onChange={(event) =>
                setTemplate(event.target.value as CardTemplate)
              }
            >
              {CARD_TEMPLATES.map((item) => (
                <option key={item} value={item}>
                  {cardTemplateName(t, item)}
                </option>
              ))}
            </Select>
            <p className="field-hint">{t('data.templateHint')}</p>
          </div>

          {notice && (
            <p className="notice">
              <Icon name="check" size={15} />
              <span>{notice}</span>
            </p>
          )}
          {error && <p className="form-error">{error}</p>}

          <p className="hint">{t('data.importHint')}</p>
        </section>
      </>
    )
  }

  return (
    <>
      {hiddenInput}
      <section className="panel data-import-panel data-mapping-panel">
        <div className="data-file-meta data-file-meta--mapping">
          <span>
            <Icon name="upload" size={13} />
            {file.name}
          </span>
          <span>{t('data.rowsCount', { n: table.rows.length })}</span>
          <span>{t('data.columnsCount', { n: table.columns.length })}</span>
          <button
            type="button"
            className="btn btn-ghost btn-small data-meta-back"
            onClick={reset}
          >
            <Icon name="chevron-left" size={14} />
            {t('data.back')}
          </button>
        </div>

        <div className="data-file-options">
          <label className="data-option">
            <span>{t('data.delimiter')}</span>
            <Select
              value={delimiterMode}
              onChange={(event) => {
                setDelimiterMode(event.target.value as 'auto' | Delimiter)
                setMapping({})
              }}
            >
              <option value="auto">{t('data.delimiterAuto')}</option>
              <option value=",">{t('data.delimiterComma')}</option>
              <option value=";">{t('data.delimiterSemicolon')}</option>
              <option value={'\t'}>{t('data.delimiterTab')}</option>
            </Select>
          </label>

          <label className="data-check">
            <input
              type="checkbox"
              checked={hasHeader}
              onChange={(event) => {
                setHasHeader(event.target.checked)
                setMapping({})
              }}
            />
            <span>{t('data.headerRow')}</span>
          </label>
        </div>

        <div className="data-target">
          {existingDecks.length > 0 && (
            <div className="segmented data-target-switch">
              <button
                type="button"
                className={targetMode === 'new' ? 'active' : ''}
                onClick={() => {
                  setTargetMode('new')
                  window.requestAnimationFrame(() => newDeckRef.current?.focus())
                }}
              >
                {t('data.newDeck')}
              </button>
              <button
                type="button"
                className={targetMode === 'existing' ? 'active' : ''}
                onClick={() => setTargetMode('existing')}
              >
                {t('data.existingDeck')}
              </button>
            </div>
          )}

          {targetMode === 'existing' && existingDecks.length > 0 ? (
            <div className="data-target-field">
              <label htmlFor="data-existing-deck">{t('data.targetDeck')}</label>
              <Select
                id="data-existing-deck"
                value={targetDeckId}
                onChange={(event) => setTargetDeckId(event.target.value)}
              >
                {existingDecks.map((deck) => (
                  <option key={deck.id} value={deck.id}>
                    {deckTitle(deck, t)}
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <div className="data-target-field">
              <label htmlFor="data-new-deck-name">{t('data.newDeckName')}</label>
              <input
                id="data-new-deck-name"
                ref={newDeckRef}
                className="data-new-deck-input"
                value={newDeckName}
                onChange={(event) => setNewDeckName(event.target.value)}
                placeholder={t('data.newDeckPlaceholder')}
                aria-label={t('data.newDeck')}
                maxLength={60}
              />
            </div>
          )}
        </div>

        <div className="mapping-list">
          {fields.map((field) => (
            <div className="mapping-row" key={field.key}>
              <div className="mapping-label">
                <strong>{t(field.labelKey)}</strong>
                <span className={field.required ? 'mapping-required' : 'mapping-optional'}>
                  {field.required ? t('data.required') : t('data.optional')}
                </span>
              </div>
              <Select
                value={mapping[field.key] ?? ''}
                aria-label={t(field.labelKey)}
                onChange={(event) => setFieldMapping(field.key, event.target.value)}
              >
                <option value="" disabled={field.required}>
                  {field.required ? t('data.selectColumn') : t('data.skipColumn')}
                </option>
                {table.columns.map((column) => (
                  <option key={column.index} value={column.index}>
                    {column.label}
                    {column.sample ? ` — ${column.sample}` : ''}
                  </option>
                ))}
              </Select>
            </div>
          ))}
        </div>

        {table.rows.length > 0 && (
          <section className="import-preview">
            <div className="import-preview-head">
              <div>
                <strong>{t('data.previewTitle')}</strong>
                <span>
                  {t('data.previewCount', {
                    shown: previewRows.length,
                    total: rowInfos.length,
                  })}
                </span>
              </div>
              {duplicateCount > 0 ? (
                <div className="import-preview-default">
                  <span>{t('data.duplicateAction')}</span>
                  <Select
                    value={duplicateMode}
                    aria-label={t('data.duplicateAction')}
                    onChange={(event) =>
                      setDuplicateMode(event.target.value as DuplicateAction)
                    }
                  >
                    <option value="skip">{t('data.duplicateSkip')}</option>
                    <option value="update">{t('data.duplicateUpdate')}</option>
                    <option value="add">{t('data.duplicateAdd')}</option>
                  </Select>
                </div>
              ) : (
                <span className="import-preview-clean">{t('data.noDuplicates')}</span>
              )}
            </div>

            <div className="import-preview-table">
              <div className="import-preview-row import-preview-row--head">
                <span>{t('data.previewRow')}</span>
                <span>{t('data.previewCard')}</span>
                <span>{t('data.previewStatus')}</span>
              </div>
              {previewRows.map((info) => {
                const action = actionFor(info)
                return (
                  <div className="import-preview-row" key={info.index}>
                    <span className="import-preview-index">{info.index + 1}</span>
                    {info.card ? (
                      <div className="import-preview-card">
                        <strong>{info.card.front}</strong>
                        <span>
                          {[previewReading(info.card), info.card.meaning]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                    ) : (
                      <span className="import-preview-invalid">
                        {t('data.previewInvalid')}
                      </span>
                    )}
                    {info.duplicate ? (
                      <div className="import-preview-duplicate">
                        <span>
                          {info.duplicateBy === 'reading'
                            ? t('data.duplicateByReading')
                            : t('data.duplicateOf', {
                                front: info.duplicate.front,
                              })}
                        </span>
                        <Select
                          value={action}
                          aria-label={t('data.duplicateAction')}
                          onChange={(event) =>
                            setRowActions((current) => ({
                              ...current,
                              [info.index]: event.target.value as DuplicateAction,
                            }))
                          }
                        >
                          <option value="skip">{t('data.duplicateSkip')}</option>
                          <option value="update">{t('data.duplicateUpdate')}</option>
                          <option value="add">{t('data.duplicateAdd')}</option>
                        </Select>
                      </div>
                    ) : (
                      <span className="import-preview-clean">
                        {info.card ? t('data.duplicateNew') : t('data.previewInvalid')}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
            {rowInfos.length > previewRows.length && (
              <p className="hint">
                {t('data.previewMore', { n: rowInfos.length - previewRows.length })}
              </p>
            )}
          </section>
        )}

        {table.rows.length === 0 && <p className="form-error">{t('data.noDataRows')}</p>}
        {error && <p className="form-error">{error}</p>}

        <div className="mapping-actions">
          <button type="button" className="btn btn-ghost" onClick={reset}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canContinue}
            onClick={importCards}
          >
            {t('data.continue')}
          </button>
        </div>

        <p className="hint">
          {template === 'kanji'
            ? t('data.kanjiMappingHint')
            : template === 'kana'
              ? t('data.kanaMappingHint')
              : t('data.wordMappingHint')}
        </p>
      </section>
    </>
  )
}
