import type { Card } from '../types'
import type { WordKanjiLink } from '../lib/card-links'
import { useI18n } from '../lib/i18n-react'
import { cardMeaning } from '../lib/content'
import { cardTemplateName } from '../lib/card-templates'
import { Icon } from './Icon'

interface WordKanjiPanelProps {
  links: WordKanjiLink[]
  emptyLabel?: string
  onPreview: (card: Card) => void
  onCreate: (kanji: string) => void
}

/** Правая колонка со словами: кандзи, которые встречаются в слове. */
export function WordKanjiPanel({
  links,
  emptyLabel,
  onPreview,
  onCreate,
}: WordKanjiPanelProps) {
  const { t } = useI18n()

  if (links.length === 0) {
    return (
      <section className="forms-panel word-kanji-panel">
        <div className="forms-panel-head">
          <div>
            <h3>{t('kanjiLinks.title')}</h3>
            <p className="field-hint">{t('kanjiLinks.hint')}</p>
          </div>
        </div>
        <p className="empty-note">{emptyLabel ?? t('kanjiLinks.empty')}</p>
      </section>
    )
  }

  return (
    <section className="forms-panel word-kanji-panel">
      <div className="forms-panel-head">
        <div>
          <h3>{t('kanjiLinks.title')}</h3>
          <p className="field-hint">{t('kanjiLinks.hint')}</p>
        </div>
      </div>
      <div className="word-kanji-list">
        {links.map(({ kanji, card }) => {
          if (!card) {
            return (
              <div className="word-kanji word-kanji--missing" key={kanji}>
                <span className="word-kanji-char">{kanji}</span>
                <span className="word-kanji-info">
                  <span className="word-kanji-missing">
                    {t('kanjiLinks.missing')}
                  </span>
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => onCreate(kanji)}
                >
                  <Icon name="plus" size={14} />
                  {t('kanjiLinks.create')}
                </button>
              </div>
            )
          }

          const meaning = cardMeaning(card, t)
          const readings = card.readings
            .map((item) => item.kana)
            .filter(Boolean)
            .join('、')

          return (
            <button
              type="button"
              className="word-kanji"
              key={kanji}
              onClick={() => onPreview(card)}
              title={t('kanjiLinks.open')}
              aria-label={`${t('kanjiLinks.open')}: ${kanji}`}
            >
              <span className="word-kanji-char">{kanji}</span>
              <span className="word-kanji-info">
                {meaning && (
                  <span className="word-kanji-meaning">{meaning}</span>
                )}
                {readings ? (
                  <span className="word-kanji-readings">{readings}</span>
                ) : (
                  !meaning && (
                    <span className="word-kanji-readings">
                      {cardTemplateName(t, card.template)}
                    </span>
                  )
                )}
              </span>
              <Icon name="eye" size={14} />
            </button>
          )
        })}
      </div>
    </section>
  )
}
