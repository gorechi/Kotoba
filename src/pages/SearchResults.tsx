import { useMemo, useState } from 'react'
import type { Card } from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { cardSearchText } from '../lib/card-browser'
import { cardMeaning, deckTitle } from '../lib/content'
import { canEditCard } from '../lib/card-ops'
import { cardTemplateName } from '../lib/card-templates'
import {
  normalizeSearchText,
  textMatchesQuery,
  textSearchSnippet,
} from '../lib/text-search'
import { Icon } from '../components/Icon'
import { CardPreview } from '../components/CardPreview'
import { CardForm } from '../components/CardForm'
import { TextReader } from '../components/TextReader'
import { useOpenText } from '../components/useOpenText'

const CARD_PAGE = 40
const TEXT_PAGE = 20

interface SearchResultsProps {
  query: string
}

export function SearchResults({ query }: SearchResultsProps) {
  const { data } = useStore()
  const { t, locale } = useI18n()
  const { openText, setOpenTextId } = useOpenText(data.texts)
  const [preview, setPreview] = useState<Card | null>(null)
  const [editing, setEditing] = useState<Card | null>(null)
  const [cardLimit, setCardLimit] = useState(CARD_PAGE)
  const [textLimit, setTextLimit] = useState(TEXT_PAGE)

  const search = normalizeSearchText(query)

  const deckMap = useMemo(
    () => new Map(data.decks.map((deck) => [deck.id, deck])),
    [data.decks],
  )
  const storyTitles = useMemo(
    () => new Map(data.stories.map((story) => [story.id, story.title])),
    [data.stories],
  )
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale.intl, { dateStyle: 'medium' }),
    [locale.intl],
  )

  const cards = useMemo(() => {
    if (!search) return []
    return data.cards.filter((card) => cardSearchText(card, t).includes(search))
  }, [data.cards, search, t])

  const texts = useMemo(() => {
    if (!search) return []
    return data.texts
      .filter((text) => {
        const story = text.storyId ? storyTitles.get(text.storyId) ?? '' : ''
        return textMatchesQuery(text, search, story)
      })
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [data.texts, search, storyTitles])

  if (openText) {
    return <TextReader text={openText} onBack={() => setOpenTextId(null)} />
  }

  const canEdit = (card: Card) => canEditCard(card, deckMap.get(card.deckId))

  const visibleCards = cards.slice(0, cardLimit)
  const visibleTexts = texts.slice(0, textLimit)

  return (
    <div className="page search-page">
      <header className="page-head">
        <div>
          <div className="eyebrow">{t('nav.search')}</div>
          <h1>{t('search.title')}</h1>
          <p className="page-sub">
            {search
              ? t('search.subtitle', { query: query.trim() })
              : t('search.hint')}
          </p>
        </div>
      </header>

      {search && (
        <>
          <section className="panel search-section">
            <div className="search-section-head">
              <h2>{t('search.cards')}</h2>
              <span className="badge">{cards.length}</span>
            </div>
            {cards.length === 0 ? (
              <p className="search-empty">{t('search.noCards')}</p>
            ) : (
              <div className="search-list">
                {visibleCards.map((card) => {
                  const deck = deckMap.get(card.deckId)
                  const meaning = cardMeaning(card, t)
                  return (
                    <div className="search-result search-result--card" key={card.id}>
                      <div className="search-result-main">
                        <span className="search-result-title">{card.front}</span>
                        <span className="search-result-meta">
                          <span className="search-result-template">
                            {cardTemplateName(t, card.template)}
                          </span>
                          {card.reading && <span>{card.reading}</span>}
                          {meaning && <span>{meaning}</span>}
                          {deck && (
                            <span className="search-result-deck">
                              <i style={{ background: deck.accent }} />
                              {deckTitle(deck, t)}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="search-result-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setPreview(card)}
                          title={t('search.previewCard')}
                          aria-label={`${t('search.previewCard')}: ${card.front}`}
                        >
                          <Icon name="eye" size={16} />
                        </button>
                        {canEdit(card) && (
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => setEditing(card)}
                            title={t('search.editCard')}
                            aria-label={`${t('search.editCard')}: ${card.front}`}
                          >
                            <Icon name="pencil" size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            {cards.length > cardLimit && (
              <button
                type="button"
                className="btn btn-ghost btn-small search-more"
                onClick={() => setCardLimit((value) => value + CARD_PAGE)}
              >
                {t('browser.showMore', {
                  n: Math.min(CARD_PAGE, cards.length - cardLimit),
                })}
              </button>
            )}
          </section>

          <section className="panel search-section">
            <div className="search-section-head">
              <h2>{t('search.texts')}</h2>
              <span className="badge">{texts.length}</span>
            </div>
            {texts.length === 0 ? (
              <p className="search-empty">{t('search.noTexts')}</p>
            ) : (
              <div className="search-list">
                {visibleTexts.map((text) => {
                  const story = text.storyId
                    ? storyTitles.get(text.storyId)
                    : undefined
                  return (
                    <button
                      type="button"
                      className="search-result search-result--text"
                      key={text.id}
                      onClick={() => setOpenTextId(text.id)}
                      title={t('search.openText')}
                    >
                      <span className="search-text-icon" aria-hidden="true">
                        <Icon name="text" size={18} />
                      </span>
                      <span className="search-text-body">
                        <span className="search-result-title">{text.title}</span>
                        <span className="search-result-preview">
                          {textSearchSnippet(text, search)}
                        </span>
                        <span className="search-result-meta">
                          {story && <span>{story}</span>}
                          {text.source && <span>{text.source}</span>}
                          <span>
                            {t('texts.createdAt', {
                              date: dateFormat.format(text.createdAt),
                            })}
                          </span>
                        </span>
                      </span>
                      <Icon
                        name="chevron-right"
                        size={16}
                        className="search-result-chevron"
                      />
                    </button>
                  )
                })}
              </div>
            )}
            {texts.length > textLimit && (
              <button
                type="button"
                className="btn btn-ghost btn-small search-more"
                onClick={() => setTextLimit((value) => value + TEXT_PAGE)}
              >
                {t('browser.showMore', {
                  n: Math.min(TEXT_PAGE, texts.length - textLimit),
                })}
              </button>
            )}
          </section>
        </>
      )}

      {preview && (
        <CardPreview
          card={preview}
          deck={deckMap.get(preview.deckId)}
          onEdit={
            canEdit(preview)
              ? () => {
                  setEditing(preview)
                  setPreview(null)
                }
              : undefined
          }
          onClose={() => setPreview(null)}
        />
      )}

      {editing && (
        <CardForm
          deckId={editing.deckId}
          card={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
