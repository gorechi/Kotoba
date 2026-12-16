import { useState, type CSSProperties, type FormEvent } from 'react'
import type { CardTemplate, Deck } from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { DEFAULT_DECK_ACCENT, DECK_ACCENTS } from '../lib/deck-accents'
import { deckDescription, deckTitle } from '../lib/content'
import {
  USER_CARD_TEMPLATES,
  cardTemplateDescription,
  cardTemplateName,
} from '../lib/card-templates'
import { finalizeKanaInput } from '../lib/cyrillic-input'
import { guessKanaMode, type KanaMode } from '../lib/romaji'
import { uid } from '../lib/utils'
import { KanaInput } from './KanaInput'
import { Modal } from './Modal'
import { Select } from './Select'

interface DeckFormProps {
  deck?: Deck
  /** Шаблон по умолчанию для новой колоды. */
  template?: CardTemplate
  onClose: () => void
  /** Вызывается после создания новой колоды. */
  onCreated?: (deck: Deck) => void
}

function templateWatermark(template: CardTemplate): string {
  if (template === 'kanji') return '漢'
  if (template === 'kana') return 'あ'
  if (template === 'verb') return '動'
  if (template === 'adjective') return '形'
  if (template === 'phrase') return '句'
  return '言'
}

export function DeckForm({
  deck,
  template = 'word',
  onClose,
  onCreated,
}: DeckFormProps) {
  const { update, trackWork } = useStore()
  const { t } = useI18n()
  const [name, setName] = useState(() => (deck ? deckTitle(deck, t) : ''))
  const [nameJp, setNameJp] = useState(deck?.nameJp ?? '')
  const [nameJpMode, setNameJpMode] = useState<KanaMode>(() => guessKanaMode(deck?.nameJp, 'hiragana'))
  const [description, setDescription] = useState(() =>
    deck ? deckDescription(deck, t) : '',
  )
  const [accent, setAccent] = useState(deck?.accent ?? DEFAULT_DECK_ACCENT)
  const [defaultTemplate, setDefaultTemplate] = useState<CardTemplate>(() => {
    const value = deck?.defaultTemplate ?? template
    return value === 'kana' ? 'word' : value
  })
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      setError(t('deckForm.nameError'))
      return
    }
    const cleanNameJp = finalizeKanaInput(nameJp, nameJpMode).trim()
    const trimmedDescription = description.trim()
    // Новую колоду создаём до update: React может вызвать updater позже
    // и не один раз, а id должен остаться стабильным.
    const created: Deck | null = deck
      ? null
      : {
          id: uid('deck'),
          name: cleanName,
          nameJp: cleanNameJp,
          description: trimmedDescription,
          accent,
          builtin: false,
          defaultTemplate,
          createdAt: Date.now(),
        }

    update((current) => {
      if (deck) {
        return {
          ...current,
          decks: current.decks.map((item) =>
            item.id === deck.id
              ? {
                  ...item,
                  name: cleanName,
                  nameJp: cleanNameJp,
                  description: trimmedDescription,
                  accent,
                  defaultTemplate,
                }
              : item,
          ),
        }
      }
      if (!created) return current
      return {
        ...current,
        decks: [...current.decks, created],
      }
    })
    if (created) onCreated?.(created)
    trackWork()
    onClose()
  }

  return (
    <Modal
      title={deck ? t('deckForm.edit') : t('deckForm.new')}
      subtitle={deck ? undefined : t('deckForm.subtitle')}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="deck-form" className="btn btn-primary">
            {deck ? t('common.save') : t('deckForm.create')}
          </button>
        </>
      }
    >
      <form id="deck-form" className="form" onSubmit={submit}>
        <div className="deck-form-preview" style={{ '--accent': accent } as CSSProperties}>
          <span className="deck-form-watermark" aria-hidden="true">
            {(nameJp.trim() || name.trim() || templateWatermark(defaultTemplate)).slice(0, 1)}
          </span>
          <span className="deck-form-preview-copy">
            <strong>{name.trim() || t('deckForm.previewNew')}</strong>
            <span>
              {nameJp.trim() ||
                cardTemplateName(t, defaultTemplate) ||
                t('deckForm.previewCustom')}
            </span>
          </span>
        </div>

        <div className="field is-required">
          <label htmlFor="deck-name">{t('deckForm.name')}</label>
          <input
            id="deck-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setError('')
            }}
            placeholder={t('deckForm.namePlaceholder')}
            autoFocus
            maxLength={60}
          />
        </div>

        <div className="field">
          <label htmlFor="deck-template">{t('deckForm.template')}</label>
          <Select
            id="deck-template"
            value={defaultTemplate}
            onChange={(event) =>
              setDefaultTemplate(event.target.value as CardTemplate)
            }
          >
            {USER_CARD_TEMPLATES.map((item) => (
              <option key={item} value={item}>
                {cardTemplateName(t, item)}
              </option>
            ))}
          </Select>
          <p className="field-hint">
            {cardTemplateDescription(t, defaultTemplate)}
          </p>
          <p className="field-hint">{t('deckForm.templateHint')}</p>
        </div>

        <div className="field">
          <label htmlFor="deck-jp">{t('deckForm.jp')}</label>
          <KanaInput
            id="deck-jp"
            value={nameJp}
            onChange={setNameJp}
            mode={nameJpMode}
            onModeChange={setNameJpMode}
            placeholder={t('deckForm.jpPlaceholder')}
            maxLength={40}
            tip={t('deckForm.jpTip')}
          />
        </div>

        <div className="field">
          <label htmlFor="deck-desc">{t('deckForm.description')}</label>
          <input
            id="deck-desc"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t('deckForm.descriptionPlaceholder')}
            maxLength={140}
          />
        </div>

        <div className="field">
          <span className="label">{t('deckForm.accent')}</span>
          <div className="swatches">
            {DECK_ACCENTS.map((color) => (
              <button
                key={color}
                type="button"
                className={`swatch${accent === color ? ' active' : ''}`}
                style={{ background: color }}
                onClick={() => setAccent(color)}
                aria-label={t('deckForm.colorAria', { color })}
              />
            ))}
          </div>
        </div>

        {error && <p className="form-error">{error}</p>}
      </form>
    </Modal>
  )
}
