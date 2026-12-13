import type { Card, CardReading } from '../../types'
import type { KanaMode } from '../../lib/romaji'
import { useI18n } from '../../lib/i18n-react'
import { guessKanaMode } from '../../lib/romaji'
import { cardMeaning } from '../../lib/content'
import { cardTemplateName } from '../../lib/card-templates'
import { Icon } from '../Icon'
import { KanaInput } from '../KanaInput'

interface KanjiCardSectionsProps {
  readings: CardReading[]
  readingModes: Record<string, KanaMode>
  onChangeKana: (id: string, value: string) => void
  onModeChange: (id: string, mode: KanaMode) => void
  onAddReading: () => void
  onRemoveReading: (id: string) => void
  linkedWords: Card[]
  validKanji: boolean
  onPreviewWord: (card: Card) => void
  onAddWord: () => void
}

/** Правая колонка карточки-кандзи: чтения и слова с этим иероглифом. */
export function KanjiCardSections({
  readings,
  readingModes,
  onChangeKana,
  onModeChange,
  onAddReading,
  onRemoveReading,
  linkedWords,
  validKanji,
  onPreviewWord,
  onAddWord,
}: KanjiCardSectionsProps) {
  const { t } = useI18n()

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
        {readings.map((item, index) => (
          <div className="kanji-row" key={item.id}>
            <KanaInput
              id={`reading-kana-${item.id}`}
              value={item.kana}
              onChange={(value) => onChangeKana(item.id, value)}
              mode={
                readingModes[item.id] ??
                guessKanaMode(item.kana, 'hiragana')
              }
              onModeChange={(mode) => onModeChange(item.id, mode)}
              placeholder={index === 0 ? 'みず' : 'すい'}
              maxLength={60}
              ariaLabel={t('kanjiForm.readingKanaAria')}
              compact
            />
            <button
              type="button"
              className="icon-btn danger kanji-remove"
              onClick={() => onRemoveReading(item.id)}
              title={t('kanjiForm.removeReading')}
              aria-label={t('kanjiForm.removeReading')}
            >
              <Icon name="x" size={16} />
            </button>
          </div>
        ))}
      </section>

      <section className="kanji-block">
        <div className="kanji-block-head">
          <div>
            <h3>{t('kanjiForm.words')}</h3>
            <p className="field-hint">{t('kanjiForm.wordsHint')}</p>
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
