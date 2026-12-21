import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import type {
  AdjectiveClass,
  Card,
  CardReading,
  CardTemplate,
  Deck,
  KanjiReadingType,
  PhrasePoliteness,
  VerbClass,
} from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { deckTitle, isProtectedDeck } from '../lib/content'
import {
  CARD_TEMPLATES,
  cardTemplateCapabilities,
  cardTemplateName,
} from '../lib/card-templates'
import { freshSrs } from '../lib/srs'
import { isKanaOnly } from '../lib/card-forms'
import { detectKanaScript } from '../lib/kana-script'
import { uid } from '../lib/utils'
import { toCyrillic } from '../lib/cyrillic'
import { toRomaji } from 'wanakana'
import {
  kanjiReadingsFor,
  normalizeReadingKana,
  readingTypeFor,
  READING_TYPE_LABEL_KEY,
} from '../lib/kanji-readings'
import { VERB_CLASSES, VERB_FORMS } from '../lib/verb-forms'
import { ADJECTIVE_CLASSES, ADJECTIVE_FORMS } from '../lib/adjective-forms'
import { phrasePolitenessLabelKey } from '../lib/phrase-card'
import { findDuplicateMatches, type DuplicateReason } from '../lib/duplicates'
import {
  decodeDelimitedBytes,
  detectDelimiter,
  parseDelimited,
  type DelimitedEncoding,
  type Delimiter,
  type TextEncoding,
} from '../lib/delimited'
import {
  csvFieldsForTemplate,
  type CsvImportField,
} from '../lib/csv-fields'
import {
  autoMapColumns,
  detectHeaderRow,
  suggestMappingByOrder,
  type CsvMappingResult,
} from '../lib/csv-mapping'
import {
  resolveCsvAutofill,
  type CsvAutofillInput,
  type CsvRowAutofill,
} from '../lib/csv-autofill'
import {
  parseCsvReadingsList,
  validateCsvRow,
  validationMessageKey,
  type CsvValidationCode,
  type CsvValidationIssue,
} from '../lib/csv-validation'
import {
  clearImportSnapshot,
  getImportSnapshot,
  setImportSnapshot,
  useImportSnapshot,
} from '../lib/import-undo'
import { Icon } from './Icon'
import { ConfirmDialog } from './Modal'
import { Select } from './Select'

type ImportField = CsvImportField
type AutoFilledField =
  | 'reading'
  | 'kanaForm'
  | 'kanjiForm'
  | 'verbClass'
  | 'adjectiveClass'
  | 'readings'

const PHRASE_POLITENESS_VALUES: PhrasePoliteness[] = ['neutral', 'polite', 'rough']
const VERB_FORM_KEYS = VERB_FORMS.map((item) => item.key)
const ADJECTIVE_FORM_KEYS = ADJECTIVE_FORMS.map((item) => item.key)

const fieldsForTemplate = csvFieldsForTemplate

const ACCENTS: Record<CardTemplate, string> = {
  kana: '#E1523D',
  kanji: '#4A5FC1',
  word: '#3F7D62',
  verb: '#B06A2E',
  adjective: '#8A5FA8',
  phrase: '#4F7C8A',
}

type DuplicateAction = 'skip' | 'update' | 'add'
type MergeMode = 'merge' | 'replace'

interface PreviewDuplicate {
  kind: 'existing' | 'row'
  card: Card
  reason: DuplicateReason
  /** Номер строки этого же файла, с которой совпала текущая. */
  rowIndex?: number
}

type PreviewFilter = 'all' | 'new' | 'duplicate' | 'error'

interface PreviewRow {
  index: number
  card: Card | null
  autoFields: AutoFilledField[]
  errors: CsvValidationIssue[]
  warnings: CsvValidationIssue[]
  searchText: string
  duplicate?: PreviewDuplicate
}

interface BuiltCard {
  card: Card | null
  autoFields: AutoFilledField[]
  errors: CsvValidationIssue[]
  warnings: CsvValidationIssue[]
}

interface ImportNotice {
  text: string
  undo?: boolean
}

type QueueStatus = 'pending' | 'active' | 'imported' | 'error'

interface ImportFileSettings {
  template: CardTemplate
  encodingMode: DelimitedEncoding
  delimiterMode: 'auto' | Delimiter
  hasHeader: boolean
  autofillEnabled: boolean
}

interface ImportQueueItem {
  id: string
  name: string
  bytes: Uint8Array
  rowsCount: number
  status: QueueStatus
  error?: string
  settings: ImportFileSettings
  mapping?: Partial<Record<ImportField, number>>
  autoMapped?: ImportField[]
}

const QUEUE_STATUS_KEYS: Record<QueueStatus, string> = {
  pending: 'data.queueStatusPending',
  active: 'data.queueStatusActive',
  imported: 'data.queueStatusImported',
  error: 'data.queueStatusError',
}

interface UpdateOptions {
  readingMode: MergeMode
  tagMode: MergeMode
  observedFormsMode: MergeMode
  updateTemplate: boolean
}

interface FieldChange {
  key: ChangeFieldKey
  labelKey: string
  before: string
  after: string
}

type ChangeFieldKey =
  | 'template'
  | 'front'
  | 'meaning'
  | 'reading'
  | 'readings'
  | 'note'
  | 'tags'
  | 'mnemonic'
  | 'kanaForm'
  | 'kanjiForm'
  | 'literal'
  | 'situation'
  | 'expectedResponse'
  | 'politeness'
  | 'observedForms'
  | 'verbClass'
  | 'verbForms'
  | 'adjectiveClass'
  | 'adjectiveForms'

const CHANGE_FIELDS: Array<{ key: ChangeFieldKey; labelKey: string }> = [
  { key: 'template', labelKey: 'data.fieldTemplate' },
  { key: 'front', labelKey: 'data.fieldKanaForm' },
  { key: 'meaning', labelKey: 'data.fieldMeaning' },
  { key: 'reading', labelKey: 'data.fieldReading' },
  { key: 'readings', labelKey: 'data.fieldReadings' },
  { key: 'note', labelKey: 'data.fieldNote' },
  { key: 'tags', labelKey: 'data.fieldTags' },
  { key: 'mnemonic', labelKey: 'data.fieldMnemonic' },
  { key: 'kanaForm', labelKey: 'data.fieldKanaForm' },
  { key: 'kanjiForm', labelKey: 'data.fieldKanjiForm' },
  { key: 'literal', labelKey: 'data.fieldLiteral' },
  { key: 'situation', labelKey: 'data.fieldSituation' },
  { key: 'expectedResponse', labelKey: 'data.fieldExpectedResponse' },
  { key: 'politeness', labelKey: 'data.fieldPoliteness' },
  { key: 'observedForms', labelKey: 'data.fieldObservedForms' },
  { key: 'verbClass', labelKey: 'data.fieldVerbClass' },
  { key: 'verbForms', labelKey: 'data.fieldVerbForms' },
  { key: 'adjectiveClass', labelKey: 'data.fieldAdjectiveClass' },
  { key: 'adjectiveForms', labelKey: 'data.fieldAdjectiveForms' },
]

const ENCODING_LABEL_KEYS: Record<TextEncoding, string> = {
  'utf-8': 'data.encodingUtf8',
  'utf-16le': 'data.encodingUtf16le',
  'utf-16be': 'data.encodingUtf16be',
  'windows-1251': 'data.encodingWindows1251',
  shift_jis: 'data.encodingShiftJis',
  'euc-jp': 'data.encodingEucJp',
}

const PREVIEW_PAGE_SIZE = 20

const PREVIEW_FILTERS: Array<{ value: PreviewFilter; labelKey: string }> = [
  { value: 'all', labelKey: 'data.previewFilterAll' },
  { value: 'new', labelKey: 'data.previewFilterNew' },
  { value: 'duplicate', labelKey: 'data.previewFilterDuplicates' },
  { value: 'error', labelKey: 'data.previewFilterErrors' },
]

function parseTags(value: string): string[] {
  return [
    ...new Set(
      value
        .split(/[,;|\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ]
}

function parseEnum<T extends string>(
  value: string,
  allowed: readonly T[],
): { value?: T; invalid: boolean } {
  const text = value.trim().toLowerCase()
  if (!text) return { invalid: false }
  if (!allowed.includes(text as T)) return { invalid: true }
  return { value: text as T, invalid: false }
}

function parseFormOverrides<K extends string>(
  value: string,
  allowed: readonly K[],
): Partial<Record<K, string>> | undefined {
  const forms: Partial<Record<K, string>> = {}
  for (const entry of value.split(/[,;|\n]/)) {
    const part = entry.trim()
    if (!part) continue
    const separator = part.search(/[=:]/)
    if (separator <= 0) continue
    const key = part.slice(0, separator).trim() as K
    const formValue = part.slice(separator + 1).trim()
    if (!allowed.includes(key) || !formValue) continue
    forms[key] = formValue
  }
  return Object.keys(forms).length ? forms : undefined
}

function mergeReadings(
  existing: CardReading[],
  imported: CardReading[],
): CardReading[] {
  const result = existing.map((item) => ({ ...item }))
  for (const item of imported) {
    const match = result.find((entry) => {
      const existingKana = normalizeReadingKana(entry.kana)
      const importedKana = normalizeReadingKana(item.kana)
      if (existingKana || importedKana) return existingKana === importedKana
      return entry.transcription === item.transcription
    })
    if (!match) {
      result.push({ ...item })
      continue
    }
    if (!match.transcription.trim() && item.transcription.trim()) {
      match.transcription = item.transcription
    }
    if (!match.type && item.type) match.type = item.type
  }
  return result
}

function mergeUniqueValues(existing: string[], incoming: string[]): string[] {
  return [...new Set([...existing, ...incoming])]
}

function hashString(value: string): string {
  let hash = 5381
  for (let index = 0; index < value.length; index += 1) {
    hash = ((hash << 5) + hash + value.charCodeAt(index)) | 0
  }
  return `${value.length}:${hash}`
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

function countRowsForBytes(
  bytes: Uint8Array,
  settings: ImportFileSettings,
): number {
  try {
    const text = decodeDelimitedBytes(bytes, settings.encodingMode).text
    if (!text.trim()) return 0
    const delimiter =
      settings.delimiterMode === 'auto'
        ? detectDelimiter(text)
        : settings.delimiterMode
    const rows = parseDelimited(text, delimiter).filter((row) =>
      row.some((cell) => cell.trim() !== ''),
    )
    return Math.max(0, rows.length - (settings.hasHeader && rows.length ? 1 : 0))
  } catch {
    return 0
  }
}

export function CsvImport({ initialTemplate }: { initialTemplate: CardTemplate }) {
  const { data, update, trackWork, replaceData } = useStore()
  const { t } = useI18n()
  const fileRef = useRef<HTMLInputElement>(null)
  const newDeckRef = useRef<HTMLInputElement>(null)
  const importSnapshot = useImportSnapshot()

  const [template, setTemplate] = useState<CardTemplate>(initialTemplate)
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null)
  const [queue, setQueue] = useState<ImportQueueItem[]>([])
  const [activeQueueId, setActiveQueueId] = useState<string | null>(null)
  const [pasteText, setPasteText] = useState('')
  const [encodingMode, setEncodingMode] = useState<DelimitedEncoding>('auto')
  const [delimiterMode, setDelimiterMode] = useState<'auto' | Delimiter>('auto')
  const [hasHeader, setHasHeader] = useState(true)
  const [mapping, setMapping] = useState<Partial<Record<ImportField, number>>>({})
  const [autoMappedFields, setAutoMappedFields] = useState<ImportField[]>([])
  const [autofillEnabled, setAutofillEnabled] = useState(true)
  const [autofillState, setAutofillState] = useState<{
    key: string
    rows: CsvRowAutofill[]
    loading: boolean
  }>({ key: '', rows: [], loading: false })
  const autofillCacheRef = useRef(new Map<string, CsvRowAutofill[]>())
  const autofillRequestRef = useRef(0)
  const [targetMode, setTargetMode] = useState<'new' | 'existing'>('new')
  const [targetDeckId, setTargetDeckId] = useState('')
  const [newDeckName, setNewDeckName] = useState('')
  const [notice, setNotice] = useState<ImportNotice | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [backupFailed, setBackupFailed] = useState(false)
  const [duplicateMode, setDuplicateMode] = useState<DuplicateAction>('skip')
  const [rowActions, setRowActions] = useState<Record<number, DuplicateAction>>({})
  const [previewFilter, setPreviewFilter] = useState<PreviewFilter>('all')
  const [previewQuery, setPreviewQuery] = useState('')
  const [previewPage, setPreviewPage] = useState(1)
  const [readingUpdateMode, setReadingUpdateMode] = useState<MergeMode>('merge')
  const [tagUpdateMode, setTagUpdateMode] = useState<MergeMode>('merge')
  const [observedFormsUpdateMode, setObservedFormsUpdateMode] =
    useState<MergeMode>('merge')
  const [updateTemplate, setUpdateTemplate] = useState(false)
  const [duplicateState, setDuplicateState] = useState<{
    key: string
    rows: Array<PreviewDuplicate | undefined>
    loading: boolean
  }>({ key: '', rows: [], loading: false })
  const duplicateCacheRef = useRef(
    new WeakMap<Card[], Map<string, Array<PreviewDuplicate | undefined>>>(),
  )
  const duplicateRequestRef = useRef(0)

  const fields = fieldsForTemplate(template)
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

  const decoded = useMemo(() => {
    if (!file) return null
    try {
      return decodeDelimitedBytes(file.bytes, encodingMode)
    } catch {
      return { text: '', encoding: 'utf-8' as TextEncoding }
    }
  }, [file, encodingMode])
  const fileText = decoded?.text ?? ''
  const sampleLine = useMemo(() => {
    const lines = fileText.split(/\r?\n/).filter((line) => line.trim())
    return (hasHeader ? (lines[1] ?? lines[0]) : lines[0]) ?? ''
  }, [fileText, hasHeader])

  const delimiter = useMemo<Delimiter>(() => {
    if (!file) return ','
    return delimiterMode === 'auto' ? detectDelimiter(fileText) : delimiterMode
  }, [file, fileText, delimiterMode])

  const translateRef = useRef(t)
  translateRef.current = t

  const table = useMemo(() => {
    if (!file) return { rows: [] as string[][], columns: [] as { index: number; label: string; sample: string }[] }

    const rows = parseDelimited(fileText, delimiter).filter((row) =>
      row.some((cell) => cell.trim() !== ''),
    )
    if (!rows.length) return { rows: [] as string[][], columns: [] as { index: number; label: string; sample: string }[] }

    const width = Math.max(...rows.map((row) => row.length))
    const header = hasHeader ? rows[0] : []
    const dataRows = hasHeader ? rows.slice(1) : rows
    const columns = Array.from({ length: width }, (_, index) => {
      const label =
        (hasHeader ? header[index]?.trim() : '') ||
        translateRef.current('data.column', { n: index + 1 })
      const sample = dataRows[0]?.[index]?.trim() ?? ''
      return { index, label: truncate(label, 42), sample: truncate(sample, 42) }
    })

    return { rows: dataRows, columns }
  }, [file, fileText, delimiter, hasHeader])

  useEffect(() => {
    if (!activeQueueId) return
    setQueue((current) => {
      const index = current.findIndex((item) => item.id === activeQueueId)
      if (index < 0) return current
      const item = current[index]
      const next = current.slice()
      next[index] = {
        ...item,
        settings: {
          template,
          encodingMode,
          delimiterMode,
          hasHeader,
          autofillEnabled,
        },
        mapping: { ...mapping },
        autoMapped: [...autoMappedFields],
        rowsCount: table.rows.length,
      }
      return next
    })
  }, [
    activeQueueId,
    template,
    encodingMode,
    delimiterMode,
    hasHeader,
    autofillEnabled,
    mapping,
    autoMappedFields,
    table.rows.length,
  ])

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
    if (!notice || (notice.undo && importSnapshot)) return
    const timer = window.setTimeout(() => setNotice(null), 4500)
    return () => window.clearTimeout(timer)
  }, [notice, importSnapshot])

  useEffect(() => {
    setDuplicateMode('skip')
    setRowActions({})
  }, [file, encodingMode, delimiterMode, hasHeader, mapping, targetMode, targetDeckId])

  const title =
    template === 'kana'
      ? t('data.kanaTitle')
      : template === 'kanji'
        ? t('data.kanjiTitle')
        : template === 'word'
          ? t('data.wordTitle')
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

  /** Пересчитывает автосопоставление для новых параметров таблицы. */
  const remapColumns = (
    text: string,
    delimiterValue: Delimiter,
    headerValue: boolean,
    templateValue: CardTemplate,
    preserve?: {
      mapping: Partial<Record<ImportField, number>>
      autoMapped: ImportField[]
    },
  ): CsvMappingResult => {
    if (!headerValue) return { mapping: {}, autoFields: [] }
    const rows = parseDelimited(text, delimiterValue).filter((row) =>
      row.some((cell) => cell.trim() !== ''),
    )
    const header = rows[0] ?? []
    const auto = autoMapColumns(templateValue, header)
    if (!preserve) return auto

    const templateFields = new Set(
      fieldsForTemplate(templateValue).map((field) => field.key),
    )
    const columnsCount = rows.reduce(
      (max, row) => Math.max(max, row.length),
      0,
    )
    const nextMapping = { ...auto.mapping }
    const nextAuto = auto.autoFields.filter(
      (field) =>
        !(
          preserve.mapping[field] !== undefined &&
          !preserve.autoMapped.includes(field)
        ),
    )
    for (const [field, index] of Object.entries(preserve.mapping) as Array<
      [ImportField, number]
    >) {
      if (!templateFields.has(field)) continue
      if (preserve.autoMapped.includes(field)) continue
      if (index >= columnsCount) continue
      nextMapping[field] = index
      const autoIndex = nextAuto.indexOf(field)
      if (autoIndex >= 0) nextAuto.splice(autoIndex, 1)
    }
    return {
      mapping: nextMapping,
      autoFields: fieldsForTemplate(templateValue)
        .map((field) => field.key)
        .filter((field) => nextAuto.includes(field)),
    }
  }

  const baseQueueSettings = (): ImportFileSettings => ({
    template,
    encodingMode: 'auto',
    delimiterMode: 'auto',
    hasHeader: false,
    autofillEnabled,
  })

  const makeQueueItemFromBytes = (
    name: string,
    bytes: Uint8Array,
  ): ImportQueueItem => {
    const baseSettings = baseQueueSettings()
    try {
      const decodedFile = decodeDelimitedBytes(bytes)
      if (!decodedFile.text.trim()) {
        return {
          id: uid('import'),
          name,
          bytes,
          rowsCount: 0,
          status: 'error',
          error: t('data.fileEmpty'),
          settings: baseSettings,
        }
      }
      const detectedDelimiter = detectDelimiter(decodedFile.text)
      const rows = parseDelimited(decodedFile.text, detectedDelimiter).filter(
        (row) => row.some((cell) => cell.trim() !== ''),
      )
      const detectedHeader = detectHeaderRow(rows)
      const settings: ImportFileSettings = {
        ...baseSettings,
        hasHeader: detectedHeader,
      }
      return {
        id: uid('import'),
        name,
        bytes,
        rowsCount: Math.max(
          0,
          rows.length - (detectedHeader && rows.length ? 1 : 0),
        ),
        status: 'pending',
        settings,
      }
    } catch {
      return {
        id: uid('import'),
        name,
        bytes,
        rowsCount: 0,
        status: 'error',
        error: t('data.fileReadError'),
        settings: baseSettings,
      }
    }
  }

  const activateQueueItem = (item: ImportQueueItem) => {
    const settings = item.settings
    setTemplate(settings.template)
    setEncodingMode(settings.encodingMode)
    setDelimiterMode(settings.delimiterMode)
    setHasHeader(settings.hasHeader)
    setAutofillEnabled(settings.autofillEnabled)

    let initialMapping: CsvMappingResult
    if (item.mapping && item.autoMapped) {
      initialMapping = {
        mapping: { ...item.mapping },
        autoFields: [...item.autoMapped],
      }
    } else {
      let text = ''
      try {
        text = decodeDelimitedBytes(item.bytes, settings.encodingMode).text
      } catch {
        text = ''
      }
      if (settings.hasHeader && text) {
        const effectiveDelimiter =
          settings.delimiterMode === 'auto'
            ? detectDelimiter(text)
            : settings.delimiterMode
        const rows = parseDelimited(text, effectiveDelimiter).filter((row) =>
          row.some((cell) => cell.trim() !== ''),
        )
        initialMapping = autoMapColumns(settings.template, rows[0] ?? [])
      } else {
        initialMapping = { mapping: {}, autoFields: [] }
      }
    }

    setFile({ name: item.name, bytes: item.bytes })
    setMapping(initialMapping.mapping)
    setAutoMappedFields(initialMapping.autoFields)
    setTargetMode('new')
    setTargetDeckId('')
    setPreviewFilter('all')
    setPreviewQuery('')
    setPreviewPage(1)
    setReadingUpdateMode('merge')
    setTagUpdateMode('merge')
    setObservedFormsUpdateMode('merge')
    setUpdateTemplate(false)
    setRowActions({})
    setNewDeckName(
      item.name.replace(/\.[^.]+$/, '').trim() || t('data.untitledDeck'),
    )
    setError(null)
    setBackupFailed(false)
    scrollToTop()
  }

  const addQueueItems = (items: ImportQueueItem[]) => {
    const first = items.find((item) => item.status === 'pending')
    setQueue((current) => {
      const base =
        !file &&
        current.length > 0 &&
        current.every(
          (item) => item.status === 'imported' || item.status === 'error',
        )
          ? []
          : current
      return [
        ...base,
        ...items.map((item) =>
          first && item.id === first.id
            ? { ...item, status: 'active' as const }
            : item,
        ),
      ]
    })
    if (first) {
      setActiveQueueId(first.id)
      activateQueueItem(first)
    }
  }

  const handleFiles = async (selectedFiles: File[]) => {
    if (selectedFiles.length === 0) return
    setError(null)
    setNotice(null)
    setBackupFailed(false)

    const items: ImportQueueItem[] = []
    for (const selected of selectedFiles) {
      const extension = selected.name.split('.').pop()?.toLowerCase()
      if (extension !== 'csv' && extension !== 'tsv') {
        items.push({
          id: uid('import'),
          name: selected.name,
          bytes: new Uint8Array(),
          rowsCount: 0,
          status: 'error',
          error: t('data.fileTypeError'),
          settings: baseQueueSettings(),
        })
        continue
      }
      try {
        const bytes = new Uint8Array(await selected.arrayBuffer())
        const item = makeQueueItemFromBytes(selected.name, bytes)
        items.push(item)
      } catch {
        items.push({
          id: uid('import'),
          name: selected.name,
          bytes: new Uint8Array(),
          rowsCount: 0,
          status: 'error',
          error: t('data.fileReadError'),
          settings: baseQueueSettings(),
        })
      }
    }

    if (selectedFiles.length === 1 && items[0].status === 'error') {
      setError(items[0].error ?? t('data.fileReadError'))
      return
    }
    addQueueItems(items)
  }

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? [])
    event.target.value = ''
    await handleFiles(selected)
  }

  const handlePastedText = (raw: string) => {
    const text = raw.trim()
    if (!text) {
      setError(t('data.fileEmpty'))
      return
    }
    setError(null)
    setNotice(null)
    setBackupFailed(false)
    const bytes = new TextEncoder().encode(raw)
    let name = t('data.pastedName')
    if (queue.some((item) => item.name === name)) {
      let suffix = 2
      while (queue.some((item) => item.name === `${name} ${suffix}`)) {
        suffix += 1
      }
      name = `${name} ${suffix}`
    }
    const item = makeQueueItemFromBytes(name, bytes)
    if (item.status === 'error') {
      setError(item.error ?? t('data.fileReadError'))
      return
    }
    addQueueItems([item])
    setPasteText('')
  }

  const openQueueItem = (item: ImportQueueItem) => {
    if (item.status !== 'pending' || busy) return
    setQueue((current) =>
      current.map((entry) => {
        if (entry.id === item.id) return { ...entry, status: 'active' }
        if (entry.status === 'active') return { ...entry, status: 'pending' }
        return entry
      }),
    )
    setActiveQueueId(item.id)
    activateQueueItem(item)
  }

  const applySettingsToQueue = () => {
    if (!activeQueueId) return
    const settings: ImportFileSettings = {
      template,
      encodingMode,
      delimiterMode,
      hasHeader,
      autofillEnabled,
    }
    setQueue((current) =>
      current.map((item) => {
        if (item.id === activeQueueId || item.status !== 'pending') return item
        return {
          ...item,
          settings,
          rowsCount: item.bytes.length
            ? countRowsForBytes(item.bytes, settings)
            : 0,
          mapping: undefined,
          autoMapped: undefined,
        }
      }),
    )
  }

  const reset = () => {
    if (activeQueueId) {
      if (queue.length <= 1) {
        setQueue([])
      } else {
        setQueue((current) =>
          current.map((item) =>
            item.id === activeQueueId
              ? { ...item, status: 'pending' }
              : item,
          ),
        )
      }
    }
    setActiveQueueId(null)
    setFile(null)
    setEncodingMode('auto')
    setMapping({})
    setAutoMappedFields([])
    setPreviewFilter('all')
    setPreviewQuery('')
    setPreviewPage(1)
    setReadingUpdateMode('merge')
    setTagUpdateMode('merge')
    setObservedFormsUpdateMode('merge')
    setUpdateTemplate(false)
    setError(null)
    setBackupFailed(false)
    scrollToTop()
  }

  const setFieldMapping = (key: ImportField, value: string) => {
    setMapping((current) => {
      const next = { ...current }
      if (value === '') delete next[key]
      else next[key] = Number(value)
      return next
    })
    setAutoMappedFields((current) => current.filter((field) => field !== key))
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

  const transcriptionFor = (kana: string) =>
    data.settings.defaultTranscription === 'cyrillic'
      ? toCyrillic(kana)
      : toRomaji(kana).toLowerCase()

  const buildKanjiReadings = (
    row: string[],
    front: string,
    autoFill: boolean,
  ): { readings: CardReading[]; invalid: boolean } => {
    const readings: CardReading[] = []
    const seenKana = new Set<string>()

    const addReading = (
      kanaValue: string,
      transcriptionValue: string,
      type?: KanjiReadingType,
    ) => {
      const kana = kanaValue.trim()
      const transcription = transcriptionValue.trim()
      if (!kana && !transcription) return
      if (kana) {
        const key = normalizeReadingKana(kana)
        if (seenKana.has(key)) return
        seenKana.add(key)
      }
      const resolvedType =
        type ?? (kana ? readingTypeFor(front, kana) : undefined)
      readings.push({
        id: uid('reading'),
        kana,
        transcription,
        ...(resolvedType ? { type: resolvedType } : {}),
      })
    }

    const parsedList = parseCsvReadingsList(cell(row, 'readings'))
    if (parsedList.invalid) return { readings: [], invalid: true }
    for (const entry of parsedList.entries) {
      addReading(
        entry.kana,
        transcriptionFor(entry.kana),
        entry.type,
      )
    }

    const readingKana = cell(row, 'readingKana')
    const transcriptionCell = cell(row, 'readingTranscription')
    if (readingKana) {
      addReading(
        readingKana,
        transcriptionCell || transcriptionFor(readingKana),
      )
    } else if (transcriptionCell) {
      addReading('', transcriptionCell)
    }

    if (autoFill && readings.length === 0) {
      const source = kanjiReadingsFor(front)
      const autoEntries: Array<{ kana: string; type: KanjiReadingType }> = [
        ...(source.on ?? []).map((kana) => ({ kana, type: 'on' as const })),
        ...(source.kun ?? []).map((kana) => ({ kana, type: 'kun' as const })),
        ...(source.nanori ?? []).map((kana) => ({
          kana,
          type: 'nanori' as const,
        })),
      ]
      for (const entry of autoEntries) {
        const kana = normalizeReadingKana(entry.kana)
        if (!kana) continue
        addReading(kana, transcriptionFor(kana), entry.type)
      }
    }

    return { readings, invalid: false }
  }

  /** Превращает строку таблицы в карточку или возвращает причины пропуска. */
  const buildCard = (
    row: string[],
    deckId: string,
    order: number,
    createdAt: number,
    auto?: CsvRowAutofill,
  ): BuiltCard => {
    const front = cell(row, 'front')
    const capabilities = cardTemplateCapabilities(template)
    const autoFields: AutoFilledField[] = []
    const validation = validateCsvRow({
      template,
      front,
      meaning: cell(row, 'meaning'),
      politeness:
        capabilities.script === 'phrase' ? cell(row, 'politeness') : '',
      verbClass:
        capabilities.forms === 'verb' ? cell(row, 'verbClass') : '',
      adjectiveClass:
        capabilities.forms === 'adjective'
          ? cell(row, 'adjectiveClass')
          : '',
      readings: template === 'kanji' ? cell(row, 'readings') : '',
      verbForms:
        capabilities.forms === 'verb' ? cell(row, 'verbForms') : '',
      adjectiveForms:
        capabilities.forms === 'adjective'
          ? cell(row, 'adjectiveForms')
          : '',
    })
    const errors: CsvValidationIssue[] = [...validation.errors]
    const warnings: CsvValidationIssue[] = [...validation.warnings]
    const failed = (): BuiltCard => ({
      card: null,
      autoFields,
      errors,
      warnings,
    })

    if (errors.length > 0 || !front) return failed()

    if (template !== 'kanji') {
      const politeness = parseEnum(
        capabilities.script === 'phrase' ? cell(row, 'politeness') : '',
        PHRASE_POLITENESS_VALUES,
      )
      const verbClass = parseEnum(
        capabilities.forms === 'verb' ? cell(row, 'verbClass') : '',
        VERB_CLASSES,
      )
      const adjectiveClass = parseEnum(
        capabilities.forms === 'adjective' ? cell(row, 'adjectiveClass') : '',
        ADJECTIVE_CLASSES,
      )
      if (politeness.invalid || verbClass.invalid || adjectiveClass.invalid) {
        return failed()
      }
      const verbForms =
        capabilities.forms === 'verb'
          ? parseFormOverrides(cell(row, 'verbForms'), VERB_FORM_KEYS)
          : undefined
      const adjectiveForms =
        capabilities.forms === 'adjective'
          ? parseFormOverrides(cell(row, 'adjectiveForms'), ADJECTIVE_FORM_KEYS)
          : undefined
      const observedForms = parseTags(cell(row, 'observedForms'))

      const kanjiWriting = capabilities.kanjiForm ? cell(row, 'kanjiForm') : ''
      let cardFront = front
      let kanaWriting = ''
      let kanjiReading = ''
      if (capabilities.kanaForm && capabilities.kanjiForm) {
        if (isKanaOnly(front) && kanjiWriting) {
          cardFront = kanjiWriting
          kanaWriting = front
          kanjiReading = kanjiWriting
        } else if (!isKanaOnly(front) && kanjiWriting) {
          cardFront = kanjiWriting
          kanjiReading = kanjiWriting
        }
      }

      let reading = cell(row, 'reading')
      if (!reading && auto?.reading) {
        reading = auto.reading
        autoFields.push('reading')
      }

      const card: Card = {
        id: uid('card'),
        deckId,
        template,
        front: cardFront,
        reading,
        meaning: cell(row, 'meaning'),
        note: cell(row, 'note'),
        mnemonic: cell(row, 'mnemonic'),
        tags: parseTags(cell(row, 'tags')),
        readings: [],
        group: 'custom',
        script: detectKanaScript(cardFront) ?? undefined,
        order,
        srs: freshSrs(),
        createdAt,
      }

      if (kanaWriting) card.kanaForm = kanaWriting
      else if (auto?.kanaForm) {
        card.kanaForm = auto.kanaForm
        autoFields.push('kanaForm')
      }
      if (kanjiReading) card.kanjiForm = kanjiReading
      else if (auto?.kanjiForm) {
        card.kanjiForm = auto.kanjiForm
        autoFields.push('kanjiForm')
      }
      if (capabilities.script === 'phrase') {
        const literal = cell(row, 'literal')
        const situation = cell(row, 'situation')
        const expectedResponse = cell(row, 'expectedResponse')
        if (literal) card.literal = literal
        if (situation) card.situation = situation
        if (expectedResponse) card.expectedResponse = expectedResponse
        card.politeness = politeness.value ?? 'neutral'
      }
      if (capabilities.forms === 'verb') {
        if (verbClass.value) card.verbClass = verbClass.value as VerbClass
        else if (auto?.verbClass) {
          card.verbClass = auto.verbClass
          autoFields.push('verbClass')
        }
        if (verbForms) card.verbForms = verbForms
      }
      if (capabilities.forms === 'adjective') {
        if (adjectiveClass.value) {
          card.adjectiveClass = adjectiveClass.value as AdjectiveClass
        } else if (auto?.adjectiveClass) {
          card.adjectiveClass = auto.adjectiveClass
          autoFields.push('adjectiveClass')
        }
        if (adjectiveForms) card.adjectiveForms = adjectiveForms
      }
      if (observedForms.length) card.observedForms = observedForms
      if (!card.reading.trim()) {
        warnings.push({ code: 'readingMissing', severity: 'warning' })
      }
      return { card, autoFields, errors, warnings }
    }

    const readingResult = buildKanjiReadings(row, front, autofillEnabled)
    if (readingResult.invalid) {
      if (
        !errors.some(
          (issue) =>
            issue.code === 'readingTypeInvalid' ||
            issue.code === 'readingsMalformed',
        )
      ) {
        errors.push({ code: 'readingTypeInvalid', severity: 'error' })
      }
      return failed()
    }
    const readings = readingResult.readings
    const meaning = cell(row, 'meaning')
    if (!meaning && !readings.length) {
      errors.push({ code: 'kanjiNeedsMeaningOrReading', severity: 'error' })
      return failed()
    }
    if (!readings.length) {
      warnings.push({ code: 'kanjiReadingsMissing', severity: 'warning' })
    }
    const hasExplicitReadingInput = Boolean(
      cell(row, 'readings') ||
        cell(row, 'readingKana') ||
        cell(row, 'readingTranscription'),
    )
    if (autofillEnabled && !hasExplicitReadingInput && readings.length > 0) {
      autoFields.push('readings')
    }

    return {
      card: {
        id: uid('card'),
        deckId,
        template,
        front,
        reading: '',
        meaning,
        note: cell(row, 'note'),
        mnemonic: cell(row, 'mnemonic'),
        tags: parseTags(cell(row, 'tags')),
        readings,
        group: 'custom',
        script: detectKanaScript(front) ?? undefined,
        order,
        srs: freshSrs(),
        createdAt,
      },
      autoFields,
      errors,
      warnings,
    }
  }

  const mappingFingerprint = useMemo(
    () =>
      Object.entries(mapping)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, value]) => `${key}:${value}`)
        .join(','),
    [mapping],
  )

  const autofillInputs = useMemo<CsvAutofillInput[]>(() => {
    if (!file) return []
    return table.rows.map((row) => ({
      template,
      front: cell(row, 'front'),
      kanjiForm:
        template !== 'kanji' && template !== 'kana' && template !== 'phrase'
          ? cell(row, 'kanjiForm')
          : '',
      reading: template === 'kanji' ? '' : cell(row, 'reading'),
      transcription: data.settings.defaultTranscription,
      enabled: autofillEnabled,
    }))
    // cell depends on mapping; keep it in the dependencies.
  }, [
    file,
    table.rows,
    mapping,
    template,
    data.settings.defaultTranscription,
    autofillEnabled,
  ])

  const autofillSignature = useMemo(() => {
    if (!file) return ''
    return `${template}|${data.settings.defaultTranscription}|${autofillEnabled ? '1' : '0'}|${mappingFingerprint}|${delimiter}|${hasHeader ? 'h' : 'n'}|${hashString(fileText)}`
  }, [
    file,
    template,
    data.settings.defaultTranscription,
    autofillEnabled,
    mappingFingerprint,
    delimiter,
    hasHeader,
    fileText,
  ])

  useEffect(() => {
    const request = autofillRequestRef.current + 1
    autofillRequestRef.current = request
    if (!file || autofillInputs.length === 0) {
      setAutofillState({ key: autofillSignature, rows: [], loading: false })
      return
    }
    const cached = autofillCacheRef.current.get(autofillSignature)
    if (cached && cached.length === autofillInputs.length) {
      setAutofillState({ key: autofillSignature, rows: cached, loading: false })
      return
    }
    setAutofillState({
      key: autofillSignature,
      rows: autofillInputs.map(() => ({})),
      loading: true,
    })
    let cancelled = false
    void (async () => {
      const results: CsvRowAutofill[] = []
      for (const input of autofillInputs) {
        results.push(await resolveCsvAutofill(input))
      }
      if (cancelled || request !== autofillRequestRef.current) return
      autofillCacheRef.current.set(autofillSignature, results)
      if (autofillCacheRef.current.size > 24) {
        const oldest = autofillCacheRef.current.keys().next().value
        if (oldest !== undefined) autofillCacheRef.current.delete(oldest)
      }
      setAutofillState({
        key: autofillSignature,
        rows: results,
        loading: false,
      })
    })().catch(() => {
      if (cancelled || request !== autofillRequestRef.current) return
      setAutofillState({
        key: autofillSignature,
        rows: autofillInputs.map(() => ({})),
        loading: false,
      })
    })
    return () => {
      cancelled = true
    }
  }, [autofillSignature, autofillInputs, file])

  const autofillRows =
    autofillState.key === autofillSignature ? autofillState.rows : []
  const autofillsLoading =
    Boolean(file) &&
    table.rows.length > 0 &&
    (autofillState.key !== autofillSignature || autofillState.loading)

  const drafts = useMemo(
    () => {
      const stamp = Date.now()
      return table.rows.map((row, index) => {
        const built = buildCard(
          row,
          'preview',
          index + 1,
          stamp + index,
          autofillRows[index],
        )
        const card = built.card
        const searchParts = [String(index + 1), ...row]
        if (card) {
          searchParts.push(
            card.front,
            card.reading,
            card.meaning,
            card.kanaForm ?? '',
            card.kanjiForm ?? '',
            card.note,
            card.mnemonic,
            card.literal ?? '',
            card.situation ?? '',
            card.expectedResponse ?? '',
            card.politeness ?? '',
            card.verbClass ?? '',
            card.adjectiveClass ?? '',
            ...card.tags,
            ...card.readings.flatMap((reading) => [
              reading.kana,
              reading.transcription,
            ]),
            ...(card.observedForms ?? []),
          )
        }
        return {
          index,
          row,
          card,
          autoFields: built.autoFields,
          errors: built.errors,
          warnings: built.warnings,
          searchText: searchParts.join(' ').toLocaleLowerCase(),
        }
      })
    },
    // buildCard uses the current mapping and settings; keep them in the deps.
    [
      mapping,
      template,
      table.rows,
      data.settings.defaultTranscription,
      autofillRows,
      autofillEnabled,
    ],
  )

  const duplicateSignature = useMemo(() => {
    if (!file) return ''
    return `${template}|${data.settings.defaultTranscription}|${mappingFingerprint}|${delimiter}|${hasHeader ? 'h' : 'n'}|${hashString(fileText)}|${autofillSignature}`
  }, [
    file,
    template,
    data.settings.defaultTranscription,
    mappingFingerprint,
    delimiter,
    hasHeader,
    fileText,
    autofillSignature,
  ])

  useEffect(() => {
    const request = duplicateRequestRef.current + 1
    duplicateRequestRef.current = request
    if (!file || drafts.length === 0) {
      setDuplicateState({ key: duplicateSignature, rows: [], loading: false })
      return
    }
    if (autofillsLoading) return
    const cards = data.cards
    const cached = duplicateCacheRef.current
      .get(cards)
      ?.get(duplicateSignature)
    if (cached) {
      setDuplicateState({ key: duplicateSignature, rows: cached, loading: false })
      return
    }

    setDuplicateState({ key: duplicateSignature, rows: [], loading: true })
    let cancelled = false
    void (async () => {
      const results: Array<PreviewDuplicate | undefined> = []
      const prior: Array<{ index: number; card: Card }> = []
      for (const draft of drafts) {
        if (!draft.card) {
          results.push(undefined)
          continue
        }
        const forms = {
          kanaForm: draft.card.kanaForm,
          kanjiForm: draft.card.kanjiForm,
          meaning: draft.card.meaning,
          template: draft.card.template,
        }
        let duplicate: PreviewDuplicate | undefined
        const matches = cards.length
          ? await findDuplicateMatches(cards, draft.card.front, forms)
          : []
        if (matches.length) {
          duplicate = {
            kind: 'existing',
            card: matches[0].card,
            reason: matches[0].reason,
          }
        } else if (prior.length) {
          const rowMatches = await findDuplicateMatches(
            prior.map((item) => item.card),
            draft.card.front,
            forms,
          )
          if (rowMatches.length) {
            const match = rowMatches[0]
            const target = prior.find((item) => item.card.id === match.card.id)
            duplicate = {
              kind: 'row',
              card: match.card,
              reason: match.reason,
              rowIndex: target?.index,
            }
          }
        }
        results.push(duplicate)
        prior.push({ index: draft.index, card: draft.card })
      }
      if (cancelled || request !== duplicateRequestRef.current) return
      let cache = duplicateCacheRef.current.get(cards)
      if (!cache) {
        cache = new Map()
        duplicateCacheRef.current.set(cards, cache)
      }
      cache.set(duplicateSignature, results)
      setDuplicateState({ key: duplicateSignature, rows: results, loading: false })
    })().catch(() => {
      if (cancelled || request !== duplicateRequestRef.current) return
      setDuplicateState({
        key: duplicateSignature,
        rows: drafts.map(() => undefined),
        loading: false,
      })
    })
    return () => {
      cancelled = true
    }
  }, [drafts, data.cards, duplicateSignature, file, autofillsLoading])

  const duplicateRows =
    duplicateState.key === duplicateSignature ? duplicateState.rows : []
  const duplicatesLoading =
    Boolean(file) &&
    drafts.length > 0 &&
    (autofillsLoading ||
      duplicateState.key !== duplicateSignature ||
      duplicateState.loading)

  const rowInfos = useMemo<PreviewRow[]>(
    () =>
      drafts.map((draft) => ({
        index: draft.index,
        card: draft.card,
        autoFields: draft.autoFields,
        errors: draft.errors,
        warnings: draft.warnings,
        searchText: draft.searchText,
        duplicate: duplicateRows[draft.index],
      })),
    [drafts, duplicateRows],
  )

  const actionFor = (info: PreviewRow): DuplicateAction => {
    if (!info.card) return 'skip'
    if (!info.duplicate) return 'add'
    return rowActions[info.index] ?? duplicateMode
  }

  const updateOptions: UpdateOptions = {
    readingMode: readingUpdateMode,
    tagMode: tagUpdateMode,
    observedFormsMode: observedFormsUpdateMode,
    updateTemplate,
  }

  /** Безопасно применяет размеченные непустые поля строки к существующей карточке. */
  const applyUpdate = (
    existing: Card,
    draft: Card,
    row: string[],
    options: UpdateOptions,
  ): Card => {
    const next: Card = { ...existing }
    const mapped = (key: ImportField) => mapping[key] !== undefined

    if (options.updateTemplate) next.template = draft.template
    if (mapped('front') && draft.front.trim()) {
      next.front = draft.front
      next.script = draft.script
    }
    if (mapped('meaning') && draft.meaning.trim()) next.meaning = draft.meaning

    if (template !== 'kanji') {
      if (mapped('reading') && cell(row, 'reading')) next.reading = draft.reading
    } else {
      const readingFieldsMapped =
        mapped('readings') ||
        mapped('readingKana') ||
        mapped('readingTranscription')
      const hasReadingInput = Boolean(
        cell(row, 'readings') ||
          cell(row, 'readingKana') ||
          cell(row, 'readingTranscription'),
      )
      if (readingFieldsMapped && hasReadingInput) {
        next.readings =
          options.readingMode === 'merge'
            ? mergeReadings(existing.readings, draft.readings)
            : draft.readings
      }
    }

    if (mapped('note') && draft.note.trim()) next.note = draft.note
    if (mapped('mnemonic') && draft.mnemonic.trim()) next.mnemonic = draft.mnemonic
    if (mapped('tags') && draft.tags.length) {
      next.tags =
        options.tagMode === 'merge'
          ? mergeUniqueValues(existing.tags, draft.tags)
          : draft.tags
    }
    if (draft.kanaForm?.trim()) next.kanaForm = draft.kanaForm
    if (draft.kanjiForm?.trim()) {
      next.kanjiForm = draft.kanjiForm
    }
    if (mapped('literal') && draft.literal?.trim()) {
      next.literal = draft.literal
    }
    if (mapped('situation') && draft.situation?.trim()) {
      next.situation = draft.situation
    }
    if (mapped('expectedResponse') && draft.expectedResponse?.trim()) {
      next.expectedResponse = draft.expectedResponse
    }
    if (
      mapped('politeness') &&
      cell(row, 'politeness') &&
      draft.politeness
    ) {
      next.politeness = draft.politeness
    }
    if (mapped('observedForms') && draft.observedForms?.length) {
      next.observedForms =
        options.observedFormsMode === 'merge'
          ? mergeUniqueValues(existing.observedForms ?? [], draft.observedForms)
          : draft.observedForms
    }
    if (mapped('verbClass') && draft.verbClass) next.verbClass = draft.verbClass
    if (mapped('verbForms') && draft.verbForms) next.verbForms = draft.verbForms
    if (mapped('adjectiveClass') && draft.adjectiveClass) {
      next.adjectiveClass = draft.adjectiveClass
    }
    if (mapped('adjectiveForms') && draft.adjectiveForms) {
      next.adjectiveForms = draft.adjectiveForms
    }
    return next
  }

  const formatReadings = (card: Card) =>
    card.readings
      .map((item) => {
        const type = item.type ?? readingTypeFor(card.front, item.kana)
        const kana = item.kana || item.transcription
        if (!kana) return ''
        return type ? `${kana} (${t(READING_TYPE_LABEL_KEY[type])})` : kana
      })
      .filter(Boolean)
      .join('、')

  const duplicateCount = rowInfos.filter((info) => info.duplicate).length
  const previewReading = (card: Card) =>
    template !== 'kanji' ? card.reading : formatReadings(card)

  const importSummary = useMemo(() => {
    let newCount = 0
    let duplicateTotal = 0
    let errorCount = 0
    let warningCount = 0
    let willAdd = 0
    let willUpdate = 0
    let willSkip = 0
    const errorTypeCounts = new Map<CsvValidationCode, number>()
    for (const info of rowInfos) {
      const invalid = info.errors.length > 0 || !info.card
      if (invalid) {
        errorCount += 1
        willSkip += 1
        for (const issue of info.errors) {
          errorTypeCounts.set(
            issue.code,
            (errorTypeCounts.get(issue.code) ?? 0) + 1,
          )
        }
        continue
      }
      if (info.warnings.length > 0) warningCount += 1
      if (info.duplicate) duplicateTotal += 1
      else newCount += 1
      const action = actionFor(info)
      if (action === 'add') willAdd += 1
      else if (action === 'update') willUpdate += 1
      else willSkip += 1
    }
    return {
      newCount,
      duplicateCount: duplicateTotal,
      errorCount,
      warningCount,
      willAdd,
      willUpdate,
      willSkip,
      errorTypes: [...errorTypeCounts.entries()].map(([code, count]) => ({
        code,
        count,
      })),
    }
  }, [rowInfos, duplicateMode, rowActions])

  const normalizedPreviewQuery = previewQuery.trim().toLocaleLowerCase()
  const filteredPreviewRows = useMemo(
    () =>
      rowInfos.filter((info) => {
        const invalid = info.errors.length > 0 || !info.card
        if (previewFilter === 'error' && !invalid) return false
        if (previewFilter === 'new' && (invalid || info.duplicate)) return false
        if (
          previewFilter === 'duplicate' &&
          (invalid || !info.duplicate)
        ) {
          return false
        }
        if (
          normalizedPreviewQuery &&
          !info.searchText.includes(normalizedPreviewQuery)
        ) {
          return false
        }
        return true
      }),
    [rowInfos, previewFilter, normalizedPreviewQuery],
  )

  useEffect(() => {
    setPreviewPage(1)
  }, [
    file,
    template,
    mappingFingerprint,
    delimiter,
    hasHeader,
    encodingMode,
    autofillSignature,
    previewFilter,
    previewQuery,
  ])

  const previewTotalPages = Math.max(
    1,
    Math.ceil(filteredPreviewRows.length / PREVIEW_PAGE_SIZE),
  )
  const previewCurrentPage = Math.min(previewPage, previewTotalPages)
  const previewRows = filteredPreviewRows.slice(
    (previewCurrentPage - 1) * PREVIEW_PAGE_SIZE,
    previewCurrentPage * PREVIEW_PAGE_SIZE,
  )

  const autoFieldLabelKey = (field: AutoFilledField): string => {
    if (field === 'kanaForm') return 'data.fieldKanaForm'
    if (field === 'kanjiForm') return 'data.fieldKanjiForm'
    if (field === 'verbClass') return 'data.fieldVerbClass'
    if (field === 'adjectiveClass') return 'data.fieldAdjectiveClass'
    if (field === 'readings') return 'data.fieldReadings'
    return 'data.fieldReading'
  }

  const orderSuggestion = !hasHeader
    ? suggestMappingByOrder(template, table.columns.length)
    : {}
  const orderSuggestionEntries = (
    Object.entries(orderSuggestion) as Array<[ImportField, number]>
  ).filter(([field, column]) => mapping[field] !== column)

  const formatCardField = (key: ChangeFieldKey, card: Card): string => {
    switch (key) {
      case 'template':
        return cardTemplateName(t, card.template)
      case 'front':
        return card.front
      case 'meaning':
        return card.meaning
      case 'reading':
        return card.reading
      case 'readings':
        return formatReadings(card)
      case 'note':
        return card.note
      case 'tags':
        return card.tags.join(', ')
      case 'mnemonic':
        return card.mnemonic
      case 'kanaForm':
        return card.kanaForm ?? ''
      case 'kanjiForm':
        return card.kanjiForm ?? ''
      case 'literal':
        return card.literal ?? ''
      case 'situation':
        return card.situation ?? ''
      case 'expectedResponse':
        return card.expectedResponse ?? ''
      case 'politeness':
        return card.politeness
          ? t(phrasePolitenessLabelKey(card.politeness))
          : ''
      case 'observedForms':
        return (card.observedForms ?? []).join(', ')
      case 'verbClass':
        return card.verbClass ?? ''
      case 'verbForms':
        return card.verbForms
          ? Object.entries(card.verbForms)
              .map(([formKey, value]) => `${formKey}=${value}`)
              .join('; ')
          : ''
      case 'adjectiveClass':
        return card.adjectiveClass ?? ''
      case 'adjectiveForms':
        return card.adjectiveForms
          ? Object.entries(card.adjectiveForms)
              .map(([formKey, value]) => `${formKey}=${value}`)
              .join('; ')
          : ''
    }
  }

  const previewChanges = (info: PreviewRow): FieldChange[] => {
    if (!info.card || !info.duplicate || actionFor(info) !== 'update') return []
    const target =
      info.duplicate.kind === 'row' && info.duplicate.rowIndex !== undefined
        ? drafts[info.duplicate.rowIndex]?.card
        : info.duplicate.kind === 'existing'
          ? info.duplicate.card
          : undefined
    if (!target) return []
    const next = applyUpdate(
      target,
      info.card,
      table.rows[info.index],
      updateOptions,
    )
    const frontLabelKey =
      fields.find((field) => field.key === 'front')?.labelKey ??
      'data.fieldKanaForm'
    const changes: FieldChange[] = []
    for (const field of CHANGE_FIELDS) {
      const before = formatCardField(field.key, target)
      const after = formatCardField(field.key, next)
      if (before !== after) {
        changes.push({
          key: field.key,
          labelKey: field.key === 'front' ? frontLabelKey : field.labelKey,
          before,
          after,
        })
      }
    }
    if (
      changes.some(
        (change) => change.key === 'kanaForm' || change.key === 'kanjiForm',
      )
    ) {
      return changes.filter((change) => change.key !== 'front')
    }
    return changes
  }

  const duplicateLabel = (duplicate: PreviewDuplicate): string => {
    if (duplicate.kind === 'row' && duplicate.rowIndex !== undefined) {
      return t('data.duplicateRow', {
        n: duplicate.rowIndex + 1,
        front: duplicate.card.front,
      })
    }
    const deck = data.decks.find((item) => item.id === duplicate.card.deckId)
    const deckName = deck ? deckTitle(deck, t) : ''
    return deckName
      ? t('data.duplicateOfDeck', {
          front: duplicate.card.front,
          deck: deckName,
        })
      : t('data.duplicateOf', { front: duplicate.card.front })
  }

  const duplicateReasonLabel = (reason: DuplicateReason): string =>
    t(
      reason === 'exact'
        ? 'data.duplicateReasonExact'
        : reason === 'lemma'
          ? 'data.duplicateReasonLemma'
          : 'data.duplicateReasonArticle',
    )

  const previewExtra = (card: Card): string[] => {
    const parts: string[] = []
    if (card.kanaForm) {
      parts.push(`${t('data.fieldKanaForm')}: ${card.kanaForm}`)
    }
    if (card.kanjiForm) {
      parts.push(`${t('data.fieldKanjiForm')}: ${card.kanjiForm}`)
    }
    if (card.literal) {
      parts.push(`${t('data.fieldLiteral')}: ${card.literal}`)
    }
    if (card.situation) {
      parts.push(`${t('data.fieldSituation')}: ${card.situation}`)
    }
    if (card.expectedResponse) {
      parts.push(`${t('data.fieldExpectedResponse')}: ${card.expectedResponse}`)
    }
    if (card.politeness) {
      parts.push(
        `${t('data.fieldPoliteness')}: ${t(phrasePolitenessLabelKey(card.politeness))}`,
      )
    }
    if (card.verbClass) {
      parts.push(`${t('data.fieldVerbClass')}: ${card.verbClass}`)
    }
    if (card.verbForms && Object.keys(card.verbForms).length) {
      parts.push(
        `${t('data.fieldVerbForms')}: ${Object.entries(card.verbForms)
          .map(([key, value]) => `${key}=${value}`)
          .join('; ')}`,
      )
    }
    if (card.adjectiveClass) {
      parts.push(`${t('data.fieldAdjectiveClass')}: ${card.adjectiveClass}`)
    }
    if (card.adjectiveForms && Object.keys(card.adjectiveForms).length) {
      parts.push(
        `${t('data.fieldAdjectiveForms')}: ${Object.entries(card.adjectiveForms)
          .map(([key, value]) => `${key}=${value}`)
          .join('; ')}`,
      )
    }
    if (card.observedForms?.length) {
      parts.push(
        `${t('data.fieldObservedForms')}: ${card.observedForms.join(', ')}`,
      )
    }
    if (card.mnemonic) {
      parts.push(`${t('data.fieldMnemonic')}: ${card.mnemonic}`)
    }
    if (card.note) {
      parts.push(`${t('data.fieldNote')}: ${card.note}`)
    }
    if (card.tags.length) {
      parts.push(`${t('data.fieldTags')}: ${card.tags.join(', ')}`)
    }
    return parts
  }

  const undoImport = () => {
    const snapshot = getImportSnapshot()
    if (!snapshot) return
    replaceData(snapshot)
    clearImportSnapshot()
    setNotice({ text: t('settings.noticeImportUndone') })
    setError(null)
  }

  /**
   * Применяет предпросмотр: добавляет новые карточки, обновляет выбранные
   * дубли и пропускает остальные. При обновлении сохраняются SRS и ID.
   */
  const importCards = async (skipBackup = false) => {
    if (!canContinue || duplicatesLoading || autofillsLoading || !file) return

    setBusy(true)
    setError(null)
    setNotice(null)
    setBackupFailed(false)

    const snapshot = data
    if (!skipBackup && window.kotoba?.backupBeforeImport) {
      try {
        await window.kotoba.backupBeforeImport(snapshot)
      } catch {
        setBusy(false)
        setBackupFailed(true)
        return
      }
    }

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
        ...snapshot.cards
          .filter((card) => card.deckId === deckId)
          .map((card) => card.order),
      ) + 1
    let order = startOrder
    let skipped = 0
    const added: Array<{ rowIndex: number; card: Card }> = []
    const updates = new Map<string, Card>()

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

      const row = table.rows[info.index]
      const built = buildCard(
        row,
        deckId,
        order,
        now + info.index,
        autofillRows[info.index],
      )
      if (!built.card) {
        skipped += 1
        return
      }
      const draft = built.card

      if (action === 'update' && info.duplicate) {
        const duplicate = info.duplicate
        if (duplicate.kind === 'row' && duplicate.rowIndex !== undefined) {
          const earlier = added.find(
            (item) => item.rowIndex === duplicate.rowIndex,
          )
          if (earlier) {
            earlier.card = applyUpdate(
              earlier.card,
              draft,
              row,
              updateOptions,
            )
            return
          }
        } else if (duplicate.kind === 'existing') {
          const existing = duplicate.card
          updates.set(
            existing.id,
            applyUpdate(existing, draft, row, updateOptions),
          )
          return
        }
      }

      added.push({
        rowIndex: info.index,
        card: {
          ...draft,
          id: uid('card'),
          deckId,
          order: order++,
          createdAt: now + info.index,
          srs: freshSrs(),
        },
      })
    })

    if (!added.length && updates.size === 0) {
      setError(t('data.importNoCards'))
      setBusy(false)
      return
    }

    setImportSnapshot(snapshot)
    update((current) => ({
      ...current,
      decks:
        newDeck && added.length ? [...current.decks, newDeck] : current.decks,
      cards: [
        ...current.cards.map((card) => updates.get(card.id) ?? card),
        ...added.map((item) => item.card),
      ],
    }))
    trackWork()

    setNotice({
      text: t('data.importResult', {
        added: added.length,
        updated: updates.size,
        skipped,
      }),
      undo: true,
    })

    if (activeQueueId) {
      const nextPending = queue.find(
        (item) => item.id !== activeQueueId && item.status === 'pending',
      )
      if (nextPending) {
        setQueue((current) =>
          current.map((item) => {
            if (item.id === activeQueueId) {
              return { ...item, status: 'imported' as const }
            }
            if (item.id === nextPending.id) {
              return { ...item, status: 'active' as const }
            }
            return item
          }),
        )
        setActiveQueueId(nextPending.id)
        activateQueueItem(nextPending)
      } else {
        setQueue((current) => {
          const updated = current.map((item) =>
            item.id === activeQueueId
              ? { ...item, status: 'imported' as const }
              : item,
          )
          return updated.some((item) => item.id !== activeQueueId)
            ? updated
            : []
        })
        setActiveQueueId(null)
        setFile(null)
        setMapping({})
        setAutoMappedFields([])
        setRowActions({})
      }
    } else {
      setFile(null)
      setMapping({})
      setAutoMappedFields([])
      setRowActions({})
    }
    setBusy(false)
  }

  const noticeElement = notice ? (
    <div className="notice import-notice" role="status">
      <Icon name="check" size={15} />
      <span className="import-notice-text">{notice.text}</span>
      {notice.undo && importSnapshot && (
        <button type="button" className="import-notice-undo" onClick={undoImport}>
          <Icon name="rotate" size={14} />
          {t('settings.undoImport')}
        </button>
      )}
      <button
        type="button"
        className="notice-close"
        aria-label={t('common.close')}
        onClick={() => setNotice(null)}
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  ) : null

  const importedQueueCount = queue.filter(
    (item) => item.status === 'imported' || item.status === 'error',
  ).length
  const queuePanel =
    queue.length > 0 && (queue.length > 1 || !file) ? (
      <section className="data-queue">
        <div className="data-queue-head">
          <div>
            <strong>{t('data.queueTitle')}</strong>
            <span>
              {t('data.queueProgress', {
                done: importedQueueCount,
                total: queue.length,
              })}
            </span>
          </div>
          <div className="data-queue-actions">
            {activeQueueId && queue.length > 1 && (
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={applySettingsToQueue}
                disabled={busy}
              >
                {t('data.queueApplyAll')}
              </button>
            )}
            {!file && (
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => {
                  setQueue([])
                  setActiveQueueId(null)
                }}
              >
                {t('data.queueClear')}
              </button>
            )}
          </div>
        </div>
        <div className="data-queue-list">
          {queue.map((item) => (
            <div
              className={`data-queue-item is-${item.status}`}
              key={item.id}
            >
              <div className="data-queue-item-main">
                <strong>{item.name}</strong>
                <span>
                  {item.error
                    ? item.error
                    : t('data.rowsCount', { n: item.rowsCount })}{' '}
                  · {t(QUEUE_STATUS_KEYS[item.status])}
                </span>
              </div>
              {item.status === 'pending' && (
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => openQueueItem(item)}
                  disabled={busy}
                >
                  {t('data.queueOpen')}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    ) : null

  const hiddenInput = (
    <input
      ref={fileRef}
      type="file"
      multiple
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

          <div className="data-paste-zone">
            <label htmlFor="data-paste-input">{t('data.pasteLabel')}</label>
            <textarea
              id="data-paste-input"
              className="data-paste-input"
              value={pasteText}
              rows={2}
              placeholder={t('data.pastePlaceholder')}
              onChange={(event) => setPasteText(event.target.value)}
              onPaste={(event) => {
                const pasted = event.clipboardData?.getData('text/plain') ?? ''
                if (!pasted.trim()) return
                event.preventDefault()
                handlePastedText(pasted)
              }}
            />
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => handlePastedText(pasteText)}
              disabled={!pasteText.trim()}
            >
              {t('data.pasteButton')}
            </button>
          </div>

          {queuePanel}
          {noticeElement}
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

        {queuePanel}
        {noticeElement}

        <div className="data-file-options">
          <div className="data-option">
            <span>{t('data.template')}</span>
            <Select
              aria-label={t('data.template')}
              value={template}
              onChange={(event) => {
                const nextTemplate = event.target.value as CardTemplate
                setTemplate(nextTemplate)
                const remapped = remapColumns(
                  fileText,
                  delimiter,
                  hasHeader,
                  nextTemplate,
                  { mapping, autoMapped: autoMappedFields },
                )
                setMapping(remapped.mapping)
                setAutoMappedFields(remapped.autoFields)
                setReadingUpdateMode('merge')
                setTagUpdateMode('merge')
                setObservedFormsUpdateMode('merge')
                setUpdateTemplate(false)
              }}
            >
              {CARD_TEMPLATES.map((item) => (
                <option key={item} value={item}>
                  {cardTemplateName(t, item)}
                </option>
              ))}
            </Select>
          </div>

          <label className="data-option">
            <span>{t('data.delimiter')}</span>
            <Select
              value={delimiterMode}
              onChange={(event) => {
                const nextMode = event.target.value as 'auto' | Delimiter
                setDelimiterMode(nextMode)
                const nextDelimiter =
                  nextMode === 'auto' ? detectDelimiter(fileText) : nextMode
                const remapped = remapColumns(
                  fileText,
                  nextDelimiter,
                  hasHeader,
                  template,
                )
                setMapping(remapped.mapping)
                setAutoMappedFields(remapped.autoFields)
              }}
            >
              <option value="auto">{t('data.delimiterAuto')}</option>
              <option value=",">{t('data.delimiterComma')}</option>
              <option value=";">{t('data.delimiterSemicolon')}</option>
              <option value={'\t'}>{t('data.delimiterTab')}</option>
            </Select>
          </label>

          <label className="data-option">
            <span>{t('data.encoding')}</span>
            <Select
              aria-label={t('data.encoding')}
              value={encodingMode}
              onChange={(event) => {
                const nextMode = event.target.value as DelimitedEncoding
                setEncodingMode(nextMode)
                try {
                  const nextText = file
                    ? decodeDelimitedBytes(file.bytes, nextMode).text
                    : fileText
                  const nextDelimiter =
                    delimiterMode === 'auto'
                      ? detectDelimiter(nextText)
                      : delimiterMode
                  const remapped = remapColumns(
                    nextText,
                    nextDelimiter,
                    hasHeader,
                    template,
                  )
                  setMapping(remapped.mapping)
                  setAutoMappedFields(remapped.autoFields)
                } catch {
                  setMapping({})
                  setAutoMappedFields([])
                }
              }}
            >
              <option value="auto">{t('data.encodingAuto')}</option>
              {(Object.keys(ENCODING_LABEL_KEYS) as TextEncoding[]).map(
                (encoding) => (
                  <option key={encoding} value={encoding}>
                    {t(ENCODING_LABEL_KEYS[encoding])}
                  </option>
                ),
              )}
            </Select>
          </label>

          <label className="data-check">
            <input
              type="checkbox"
              checked={hasHeader}
              onChange={(event) => {
                const checked = event.target.checked
                setHasHeader(checked)
                const remapped = remapColumns(
                  fileText,
                  delimiter,
                  checked,
                  template,
                )
                setMapping(remapped.mapping)
                setAutoMappedFields(remapped.autoFields)
              }}
            />
            <span>{t('data.headerRow')}</span>
          </label>

          <label className="data-check">
            <input
              type="checkbox"
              checked={autofillEnabled}
              onChange={(event) => setAutofillEnabled(event.target.checked)}
            />
            <span>{t('data.autofill')}</span>
          </label>

          {targetMode === 'existing' && (
            <>
              <label className="data-option">
                <span>{t('data.tagUpdate')}</span>
                <Select
                  aria-label={t('data.tagUpdate')}
                  value={tagUpdateMode}
                  onChange={(event) =>
                    setTagUpdateMode(event.target.value as MergeMode)
                  }
                >
                  <option value="merge">{t('data.readingUpdateMerge')}</option>
                  <option value="replace">
                    {t('data.readingUpdateReplace')}
                  </option>
                </Select>
              </label>

              {cardTemplateCapabilities(template).forms !== null && (
                <label className="data-option">
                  <span>{t('data.observedFormsUpdate')}</span>
                  <Select
                    aria-label={t('data.observedFormsUpdate')}
                    value={observedFormsUpdateMode}
                    onChange={(event) =>
                      setObservedFormsUpdateMode(event.target.value as MergeMode)
                    }
                  >
                    <option value="merge">
                      {t('data.readingUpdateMerge')}
                    </option>
                    <option value="replace">
                      {t('data.readingUpdateReplace')}
                    </option>
                  </Select>
                </label>
              )}

              {template === 'kanji' && (
                <label className="data-option">
                  <span>{t('data.readingUpdate')}</span>
                  <Select
                    aria-label={t('data.readingUpdate')}
                    value={readingUpdateMode}
                    onChange={(event) =>
                      setReadingUpdateMode(event.target.value as MergeMode)
                    }
                  >
                    <option value="merge">
                      {t('data.readingUpdateMerge')}
                    </option>
                    <option value="replace">
                      {t('data.readingUpdateReplace')}
                    </option>
                  </Select>
                </label>
              )}

              <label className="data-check">
                <input
                  type="checkbox"
                  checked={updateTemplate}
                  onChange={(event) => setUpdateTemplate(event.target.checked)}
                />
                <span>{t('data.updateTemplate')}</span>
              </label>
            </>
          )}
        </div>

        {decoded && (
          <div className="data-encoding-info">
            <span>
              {t('data.encodingDetected', {
                encoding: t(ENCODING_LABEL_KEYS[decoded.encoding]),
              })}
            </span>
            <span>{t('data.encodingSample')}</span>
            <code className="data-encoding-sample" title={sampleLine}>
              {truncate(sampleLine, 100)}
            </code>
          </div>
        )}

        {!hasHeader &&
          table.columns.length > 0 &&
          table.rows.length > 0 &&
          orderSuggestionEntries.length > 0 && (
            <div className="data-order-suggestion">
              <div className="data-order-suggestion-copy">
                <strong>{t('data.orderSuggestion')}</strong>
                <div className="data-order-suggestion-list">
                  {orderSuggestionEntries.map(([field, column]) => {
                    const fieldDef = fields.find((item) => item.key === field)
                    return (
                      <span key={field}>
                        {t(fieldDef?.labelKey ?? 'data.fieldReading')} ←{' '}
                        {table.columns[column]?.label ?? ''}
                      </span>
                    )
                  })}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => {
                  setMapping(orderSuggestion)
                  setAutoMappedFields([])
                }}
              >
                {t('data.applyOrderSuggestion')}
              </button>
            </div>
          )}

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
                <span className="mapping-meta">
                  <span
                    className={field.required ? 'mapping-required' : 'mapping-optional'}
                  >
                    {field.required ? t('data.required') : t('data.optional')}
                  </span>
                  {autoMappedFields.includes(field.key) && (
                    <span className="mapping-auto">{t('data.mappingAuto')}</span>
                  )}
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
                    total: filteredPreviewRows.length,
                  })}
                </span>
              </div>
              {duplicatesLoading ? (
                <span className="import-preview-clean">
                  {t('data.duplicatesChecking')}
                </span>
              ) : duplicateCount > 0 ? (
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

            {!duplicatesLoading && (
              <div className="import-preview-summary">
                <div className="import-preview-summary-row">
                  <span>
                    {t('data.previewSummaryNew', {
                      n: importSummary.newCount,
                    })}
                  </span>
                  <span>
                    {t('data.previewSummaryDuplicates', {
                      n: importSummary.duplicateCount,
                    })}
                  </span>
                  <span>
                    {t('data.previewSummaryErrors', {
                      n: importSummary.errorCount,
                    })}
                  </span>
                  {importSummary.warningCount > 0 && (
                    <span>
                      {t('data.previewSummaryWarnings', {
                        n: importSummary.warningCount,
                      })}
                    </span>
                  )}
                </div>
                <div className="import-preview-summary-row import-preview-summary-row--plan">
                  <strong>
                    {t('data.previewWillAdd', { n: importSummary.willAdd })}
                  </strong>
                  <strong>
                    {t('data.previewWillUpdate', {
                      n: importSummary.willUpdate,
                    })}
                  </strong>
                  <strong>
                    {t('data.previewWillSkip', { n: importSummary.willSkip })}
                  </strong>
                </div>
                {importSummary.errorTypes.length > 0 && (
                  <div className="import-preview-error-types">
                    {importSummary.errorTypes.map(({ code, count }) => (
                      <span className="import-preview-error-type" key={code}>
                        {t(validationMessageKey(code))}: {count}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="import-preview-toolbar">
              <div
                className="segmented import-preview-filters"
                role="group"
                aria-label={t('data.previewFilterLabel')}
              >
                {PREVIEW_FILTERS.map((filter) => (
                  <button
                    type="button"
                    key={filter.value}
                    className={previewFilter === filter.value ? 'active' : ''}
                    aria-pressed={previewFilter === filter.value}
                    onClick={() => {
                      setPreviewFilter(filter.value)
                      setPreviewPage(1)
                    }}
                  >
                    {t(filter.labelKey)}
                  </button>
                ))}
              </div>
              <input
                type="search"
                className="import-preview-search"
                value={previewQuery}
                onChange={(event) => {
                  setPreviewQuery(event.target.value)
                  setPreviewPage(1)
                }}
                placeholder={t('data.previewSearchPlaceholder')}
                aria-label={t('data.previewSearch')}
              />
            </div>

            <div className="import-preview-table">
              <div className="import-preview-row import-preview-row--head">
                <span>{t('data.previewRow')}</span>
                <span>{t('data.previewCard')}</span>
                <span>{t('data.previewStatus')}</span>
              </div>
              {previewRows.length === 0 ? (
                <p className="hint import-preview-empty">
                  {t('data.previewNoMatches')}
                </p>
              ) : (
                previewRows.map((info) => {
                  const action = actionFor(info)
                  const extra = info.card ? previewExtra(info.card) : []
                  const changes = previewChanges(info)
                  return (
                    <div className="import-preview-row" key={info.index}>
                      <span className="import-preview-index">{info.index + 1}</span>
                      <div className="import-preview-card">
                        {info.card ? (
                          <>
                            <strong>{info.card.front}</strong>
                            {template === 'kanji' ? (
                              <>
                                {previewReading(info.card) && (
                                  <span className="import-preview-readings">
                                    {previewReading(info.card)}
                                  </span>
                                )}
                                {info.card.meaning && (
                                  <span>
                                    {t('data.fieldMeaning')}: {info.card.meaning}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span>
                                {[previewReading(info.card), info.card.meaning]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            )}
                            {extra.length > 0 && (
                              <span className="import-preview-extra">
                                {extra.join(' · ')}
                              </span>
                            )}
                            {info.autoFields.length > 0 && (
                              <span className="import-preview-auto">
                                {t('data.autofillPreview', {
                                  fields: info.autoFields
                                    .map((field) => t(autoFieldLabelKey(field)))
                                    .join(', '),
                                })}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="import-preview-invalid">
                            {t('data.previewInvalid')}
                          </span>
                        )}
                        {info.errors.length > 0 && (
                          <div className="import-preview-issues">
                            {info.errors.map((issue, issueIndex) => (
                              <span
                                className="import-preview-issue is-error"
                                key={`${issue.code}-${issueIndex}`}
                              >
                                {t(validationMessageKey(issue.code))}
                              </span>
                            ))}
                          </div>
                        )}
                        {info.warnings.length > 0 && (
                          <div className="import-preview-issues import-preview-issues--warning">
                            {info.warnings.map((issue, issueIndex) => (
                              <span
                                className="import-preview-issue is-warning"
                                key={`${issue.code}-${issueIndex}`}
                              >
                                {t(validationMessageKey(issue.code))}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      {info.duplicate ? (
                        <div className="import-preview-duplicate-wrap">
                          <div className="import-preview-duplicate">
                            <span className="import-preview-duplicate-meta">
                              <span>{duplicateLabel(info.duplicate)}</span>
                              <span className="import-preview-reason">
                                {duplicateReasonLabel(info.duplicate.reason)}
                              </span>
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
                          {changes.length > 0 && (
                            <div className="import-preview-changes">
                              {changes.map((change) => (
                                <span
                                  className="import-preview-change"
                                  key={change.key}
                                >
                                  <strong>{t(change.labelKey)}</strong>:{' '}
                                  {change.before || '—'} → {change.after || '—'}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="import-preview-clean">
                          {info.card ? t('data.duplicateNew') : t('data.previewInvalid')}
                        </span>
                      )}
                    </div>
                  )
                })
              )}
            </div>
            {previewTotalPages > 1 && (
              <div className="import-preview-pager">
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  disabled={previewCurrentPage <= 1}
                  onClick={() =>
                    setPreviewPage(Math.max(1, previewCurrentPage - 1))
                  }
                >
                  {t('data.previewPrev')}
                </button>
                <span>
                  {t('data.previewPageInfo', {
                    page: previewCurrentPage,
                    total: previewTotalPages,
                  })}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  disabled={previewCurrentPage >= previewTotalPages}
                  onClick={() =>
                    setPreviewPage(Math.min(previewTotalPages, previewCurrentPage + 1))
                  }
                >
                  {t('data.previewNext')}
                </button>
              </div>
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
            disabled={!canContinue || duplicatesLoading}
            onClick={() => void importCards()}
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
      {backupFailed && (
        <ConfirmDialog
          title={t('data.importBackupFailedTitle')}
          text={t('data.importBackupFailed')}
          confirmLabel={t('data.importContinueWithoutBackup')}
          danger
          onConfirm={() => {
            void importCards(true)
          }}
          onClose={() => setBackupFailed(false)}
        />
      )}
    </>
  )
}
