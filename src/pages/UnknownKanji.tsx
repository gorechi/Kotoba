import { useMemo, useState } from 'react'
import type { Card, Route } from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { cardMeaning, deckTitle } from '../lib/content'
import { cardSearchText } from '../lib/card-browser'
import { buildUnknownKanjiIndex } from '../lib/unknown-kanji'
import { CardForm } from '../components/CardForm'
import { CardPreview } from '../components/CardPreview'
import { Icon } from '../components/Icon'
import { Modal } from '../components/Modal'

interface UnknownKanjiProps {
  onNavigate: (route: Route) => void
}

/** Обзор кандзи, которые встречаются в словах, но ещё не получили свою карточку. */
export function UnknownKanji({ onNavigate }: UnknownKanjiProps) {
  const { data } = useStore()
  const { t } = useI18n()
  const [query, setQuery] = useState('')
  const [createKanji, setCreateKanji] = useState<string | null>(null)
  const [wordsKanji, setWordsKanji] = useState<string | null>(null)
  const [previewCard, setPreviewCard] = useState<Card | null>(null)

  const index = useMemo(() => buildUnknownKanjiIndex(data.cards), [data.cards])
  const entries = index.entries
  const wordsCount = index.unknownByCard.size
  const filter = query.trim().toLowerCase()
  const wordsEntry = wordsKanji
    ? (entries.find((entry) => entry.kanji === wordsKanji) ?? null)
    : null

  const visibleEntries = useMemo(() => {
    if (!filter) return entries
    return entries.filter(
      (entry) =>
        entry.kanji === filter ||
        entry.cards.some((card) => cardSearchText(card, t).includes(filter)),
    )
  }, [entries, filter, t])

  return (
    <div className="page unknown-kanji-page">
      <button
        type="button"
        className="back-btn"
        onClick={() => onNavigate({ name: 'decks', tab: 'kanji' })}
      >
        <Icon name="chevron-left" size={16} /> {t('unknownKanji.back')}
      </button>

      <header className="page-head">
        <div>
          <div className="eyebrow">{t('unknownKanji.eyebrow')}</div>
          <h1>{t('unknownKanji.title')}</h1>
          <p className="page-sub">{t('unknownKanji.subtitle')}</p>
        </div>
      </header>

      {entries.length === 0 ? (
        <div className="panel unknown-kanji-empty">
          <span className="unknown-kanji-empty-icon">
            <Icon name="check" size={20} />
          </span>
          <strong>{t('unknownKanji.emptyTitle')}</strong>
          <p>{t('unknownKanji.empty')}</p>
        </div>
      ) : (
        <>
          <section className="panel unknown-kanji-toolbar">
            <div className="unknown-kanji-summary">
              <span>{t('unknownKanji.summaryKanji', { n: entries.length })}</span>
              <span>{t('unknownKanji.summaryWords', { n: wordsCount })}</span>
            </div>
            <div className="search unknown-kanji-search">
              <Icon name="search" size={16} />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('unknownKanji.searchPlaceholder')}
                aria-label={t('unknownKanji.searchLabel')}
              />
            </div>
          </section>

          {visibleEntries.length === 0 ? (
            <p className="empty-note">{t('unknownKanji.emptyFiltered')}</p>
          ) : (
            <div className="unknown-kanji-list">
              {visibleEntries.map((entry) => (
                <article className="unknown-kanji-row" key={entry.kanji}>
                  <span className="unknown-kanji-char">{entry.kanji}</span>
                  <div className="unknown-kanji-body">
                    <span className="unknown-kanji-count">
                      {t('unknownKanji.wordCount', { n: entry.cards.length })}
                    </span>
                    <div className="unknown-kanji-examples">
                      {entry.cards.slice(0, 3).map((card) => {
                        const surface = card.kanjiForm || card.front
                        const reading = card.kanaForm || card.reading || ''
                        const meaning = cardMeaning(card, t)
                        return (
                          <button
                            type="button"
                            className="unknown-kanji-example"
                            key={card.id}
                            onClick={() => setPreviewCard(card)}
                            aria-label={t('unknownKanji.openWordAria', {
                              word: surface,
                            })}
                            title={t('unknownKanji.openWord')}
                          >
                            <span className="unknown-kanji-example-word">
                              {surface}
                            </span>
                            {(reading || meaning) && (
                              <span className="unknown-kanji-example-meta">
                                {[reading, meaning].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </button>
                        )
                      })}
                      {entry.cards.length > 3 && (
                        <span className="unknown-kanji-more">
                          +{entry.cards.length - 3}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="unknown-kanji-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => setWordsKanji(entry.kanji)}
                      aria-label={t('unknownKanji.showWordsAria', {
                        kanji: entry.kanji,
                      })}
                    >
                      <Icon name="search" size={14} />
                      {t('unknownKanji.showWords')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      onClick={() => setCreateKanji(entry.kanji)}
                      aria-label={t('unknownKanji.createCardAria', {
                        kanji: entry.kanji,
                      })}
                    >
                      <Icon name="plus" size={14} />
                      {t('unknownKanji.createCard')}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {wordsEntry && (
        <Modal
          title={t('unknownKanji.wordsTitle', { kanji: wordsEntry.kanji })}
          subtitle={t('unknownKanji.wordCount', {
            n: wordsEntry.cards.length,
          })}
          onClose={() => setWordsKanji(null)}
          wide
          footer={
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setWordsKanji(null)}
            >
              {t('common.close')}
            </button>
          }
        >
          <div className="unknown-kanji-word-list">
            {wordsEntry.cards.map((card) => {
              const surface = card.kanjiForm || card.front
              const reading = card.kanaForm || card.reading || ''
              const meaning = cardMeaning(card, t)
              const deck = data.decks.find((item) => item.id === card.deckId)
              return (
                <button
                  type="button"
                  className="unknown-kanji-word"
                  key={card.id}
                  onClick={() => setPreviewCard(card)}
                  aria-label={t('unknownKanji.openWordAria', {
                    word: surface,
                  })}
                >
                  <span className="unknown-kanji-word-main">
                    <strong>{surface}</strong>
                    {(reading || meaning) && (
                      <span>
                        {[reading, meaning].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </span>
                  {deck && (
                    <span className="unknown-kanji-word-deck">
                      <i style={{ background: deck.accent }} />
                      {deckTitle(deck, t)}
                    </span>
                  )}
                  <Icon name="eye" size={15} />
                </button>
              )
            })}
          </div>
        </Modal>
      )}

      {createKanji && (
        <CardForm
          deckId=""
          allowDeckChange
          deckTemplates={['kanji']}
          initialTemplate="kanji"
          initialFront={createKanji}
          allowedTemplates={['kanji']}
          idPrefix="unknown-kanji-create"
          onClose={() => setCreateKanji(null)}
        />
      )}

      {previewCard && (
        <CardPreview
          card={previewCard}
          deck={data.decks.find((deck) => deck.id === previewCard.deckId)}
          onClose={() => setPreviewCard(null)}
        />
      )}
    </div>
  )
}
