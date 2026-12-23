import { useState } from 'react'
import type {
  Card,
  CardReading,
  KanjiReadingType,
  StudyMode,
} from '../../types'
import type { KanaMode } from '../../lib/romaji'
import { useI18n } from '../../lib/i18n-react'
import { guessKanaMode } from '../../lib/romaji'
import { cardMeaning } from '../../lib/content'
import { cardTemplateName } from '../../lib/card-templates'
import { hasKanjiReadings, readingTypeFor } from '../../lib/kanji-readings'
import { Icon } from '../Icon'
import { KanaInput } from '../KanaInput'
import { Select } from '../Select'

interface KanjiCardSectionsProps {
  kanji: string
  readings: CardReading[]
  readingModes: Record<string, KanaMode>
  onChangeKana: (id: string, value: string) => void
  onModeChange: (id: string, mode: KanaMode) => void
  onChangeType: (id: string, type: KanjiReadingType | undefined) => void
  onAddReading: () => void
  onRemoveReading: (id: string) => void
  linkedWords: Card[]
  validKanji: boolean
  onPreviewWord: (card: Card) => void
  onAddWord: () => void
  onStudyWords?: (mode: StudyMode) => void
}

/** Правая колонка карточки-кандзи: чтения и слова с этим иероглифом. */
export function KanjiCardSections({
  kanji,
  readings,
  readingModes,
  onChangeKana,
  onModeChange,
  onChangeType,
  onAddReading,
  onRemoveReading,
  linkedWords,
  validKanji,
  onPreviewWord,
  onAddWord,
  onStudyWords,
}: KanjiCardSectionsProps) {
  const { t } = useI18n()
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const kanjiKnown = hasKanjiReadings(kanji)
  const canStudyWords =
    validKanji &&
    Boolean(onStudyWords) &&
    linkedWords.some((item) => !item.suspended)

  return (
    <>
      <section className="kanji-block">
        <div className="kanji-block-head">
          <div>
            <h3>{t('kanjiForm.readings')}</h3>
            <p className="field-hint">{t('kanjiForm.readingsHint')}</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={onAddReading}
          >
            <Icon name="plus" size={14} />
            {t('common.add')}
          </button>
        </div>
        {readings.map((item) => {
          const type = item.type ?? readingTypeFor(kanji, item.kana) ?? ''
          const unknownReading =
            kanjiKnown &&
            checked.has(item.id) &&
            item.kana.trim().length > 0 &&
            !readingTypeFor(kanji, item.kana)
          return (
            <div className="kanji-row" key={item.id}>
              <KanaInput
                id={`reading-kana-${item.id}`}
                value={item.kana}
                onChange={(value) => {
                  setChecked((current) => {
                    if (!current.has(item.id)) return current
                    const next = new Set(current)
                    next.delete(item.id)
                    return next
                  })
                  onChangeKana(item.id, value)
                }}
                onBlur={() =>
                  setChecked((current) => new Set(current).add(item.id))
                }
                mode={
                  readingModes[item.id] ??
                  guessKanaMode(item.kana, 'hiragana')
                }
                onModeChange={(mode) => onModeChange(item.id, mode)}
                maxLength={60}
                ariaLabel={t('kanjiForm.readingKanaAria')}
                compact
              />
              <div className="kanji-reading-type-field">
                <Select
                  value={type}
                  onChange={(event) => {
                    setChecked((current) => new Set(current).add(item.id))
                    onChangeType(
                      item.id,
                      (event.target.value || undefined) as
                        | KanjiReadingType
                        | undefined,
                    )
                  }}
                  aria-label={t('kanjiForm.readingTypeAria')}
                  title={t('kanjiForm.readingTypeAria')}
                >
                  <option value="" disabled>
                    {t('kanjiForm.readingTypeUnknown')}
                  </option>
                  <option value="on">{t('kanjiForm.readingTypeOn')}</option>
                  <option value="kun">{t('kanjiForm.readingTypeKun')}</option>
                  <option value="nanori">
                    {t('kanjiForm.readingTypeNanori')}
                  </option>
                </Select>
              </div>
              <button
                type="button"
                className="icon-btn danger kanji-remove"
                onClick={() => onRemoveReading(item.id)}
                title={t('kanjiForm.removeReading')}
                aria-label={t('kanjiForm.removeReading')}
              >
                <Icon name="x" size={16} />
              </button>
              {unknownReading && (
                <p className="field-hint reading-warning" role="status">
                  {t('kanjiForm.readingUnknown', { kanji })}
                </p>
              )}
            </div>
          )
        })}
      </section>

      <section className="kanji-block">
        <div className="kanji-block-head">
          <div className="kanji-words-head">
            <div>
              <h3>{t('kanjiForm.words')}</h3>
              <p className="field-hint">{t('kanjiForm.wordsHint')}</p>
            </div>
            {linkedWords.length > 0 && (
              <div
                className="kanji-study-actions"
                role="group"
                aria-label={t('kanjiForm.studyGroupAria')}
              >
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onStudyWords?.('reading')}
                  disabled={!canStudyWords}
                  title={t('kanjiForm.studyReading')}
                  aria-label={t('kanjiForm.studyReading')}
                >
                  <Icon name="book" size={16} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onStudyWords?.('writing')}
                  disabled={!canStudyWords}
                  title={t('kanjiForm.studyWriting')}
                  aria-label={t('kanjiForm.studyWriting')}
                >
                  <Icon name="pencil" size={16} />
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={onAddWord}
            disabled={!validKanji}
          >
            <Icon name="plus" size={14} />
            {t('kanjiForm.addWord')}
          </button>
        </div>
        {linkedWords.length > 0 ? (
          <div className="kanji-word-list">
            {linkedWords.map((item) => {
              const meaning = cardMeaning(item, t)
              return (
                <button
                  type="button"
                  className="kanji-word"
                  key={item.id}
                  onClick={() => onPreviewWord(item)}
                >
                  <span className="kanji-word-head">
                    <span className="kanji-word-front">{item.front}</span>
                    <span className="kanji-word-template">
                      {cardTemplateName(t, item.template)}
                    </span>
                  </span>
                  {item.reading && (
                    <span className="kanji-word-reading">{item.reading}</span>
                  )}
                  {meaning && (
                    <span className="kanji-word-meaning">{meaning}</span>
                  )}
                </button>
              )
            })}
          </div>
        ) : (
          <p className="empty-note">
            {validKanji ? t('kanjiForm.noWords') : t('kanjiForm.noKanji')}
          </p>
        )}
      </section>
    </>
  )
}
