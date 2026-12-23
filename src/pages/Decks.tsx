import { useMemo, useState, type CSSProperties } from 'react'
import type { Card, CardTemplate, Route } from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import {
  cardMeaning,
  cardNote,
  cardSpeakText,
  deckDescription,
  deckTitle,
  isProtectedDeck,
} from '../lib/content'
import { cardTemplateName, isKanjiTemplate } from '../lib/card-templates'
import { speakJa } from '../lib/tts'
import { DeckCard } from '../components/DeckCard'
import { DeckForm } from '../components/DeckForm'
import { DeckTabs } from '../components/DeckTabs'
import { DeckSettingsForm } from '../components/DeckSettingsForm'
import { MergeDecksDialog } from '../components/MergeDecksDialog'
import { CardForm } from '../components/CardForm'
import { CardPreview } from '../components/CardPreview'
import { ConfirmDialog } from '../components/Modal'
import { FitText } from '../components/FitText'
import { Icon } from '../components/Icon'
import {
  DECK_TAGS_COLLAPSED as MAX_TAGS_COLLAPSED,
  useDeckCardFilters,
} from './deck-detail/useDeckCardFilters'
import { ModeSwitch } from '../components/ModeSwitch'
import { deckStat } from '../lib/stats'
import {
  effectiveStudyMode,
  getDeckSettings,
  remainingNewForDeck,
  remainingReviewForDeck,
} from '../lib/deck-settings'
import { dueLabel } from '../lib/utils'
import { trashCards, trashDeck } from '../lib/trash'
import { buildUnknownKanjiIndex } from '../lib/unknown-kanji'
import { studyableKanjiSet } from '../lib/kanji-study'
import { useKanjiWordsStudy } from '../lib/study-launch'

interface DecksProps {
  /** Вкладка по базовому шаблону колоды. */
  tab?: CardTemplate
  onNavigate: (route: Route) => void
  onStudy: (deckId: string) => void
}

export function Decks({ tab = 'kana', onNavigate, onStudy }: DecksProps) {
  const { data } = useStore()
  const { t } = useI18n()
  const [creating, setCreating] = useState(false)
  const now = Date.now()
  const canCreate = tab !== 'kana'
  const decks = data.decks
    .filter((deck) => deck.defaultTemplate === tab)
    .sort((a, b) => Number(b.builtin) - Number(a.builtin) || a.createdAt - b.createdAt)
  const unknownKanji = useMemo(
    () => (tab === 'kanji' ? buildUnknownKanjiIndex(data.cards) : null),
    [data.cards, tab],
  )

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">{t('decks.eyebrow')}</div>
          <h1>{t('decks.title')}</h1>
          <p className="page-sub">{t('decks.subtitle')}</p>
        </div>
        <div className="page-head-actions">
          <ModeSwitch />
          {canCreate && (
            <button className="btn btn-primary" onClick={() => setCreating(true)}>
              <Icon name="plus" size={18} />
              {t('decks.new')}
            </button>
          )}
        </div>
      </header>

      <DeckTabs
        value={tab}
        onChange={(next) => onNavigate({ name: 'decks', tab: next })}
      />

      {unknownKanji && unknownKanji.entries.length > 0 && (
        <button
          type="button"
          className="unknown-kanji-strip"
          onClick={() => onNavigate({ name: 'unknownKanji' })}
        >
          <span className="unknown-kanji-strip-icon">
            <Icon name="search" size={17} />
          </span>
          <span className="unknown-kanji-strip-copy">
            <strong>{t('unknownKanji.title')}</strong>
            <span>
              {t('unknownKanji.stripMeta', {
                kanji: unknownKanji.entries.length,
                words: unknownKanji.unknownByCard.size,
              })}
            </span>
          </span>
          <Icon name="arrow-right" size={16} />
        </button>
      )}

      {decks.length === 0 && (
        <p className="empty-note">{t('decks.empty')}</p>
      )}

      <div
        className="deck-grid"
        id="deck-tab-panel"
        role="tabpanel"
        aria-labelledby={`deck-tab-${tab}`}
      >
        {decks.map((deck) => {
          const stat = deckStat(data.cards, deck.id, now)
          return (
            <DeckCard
              key={deck.id}
              deck={deck}
              stat={stat}
              newCount={Math.min(
                stat.fresh,
                remainingNewForDeck(data.history, deck, data.settings, now),
              )}
              dueCount={Math.min(
                stat.due,
                remainingReviewForDeck(
                  data.history,
                  deck,
                  now,
                  data.settings.dayStartHour,
                ),
              )}
              onOpen={() => onNavigate({ name: 'deck', deckId: deck.id })}
              onStudy={() => onStudy(deck.id)}
            />
          )
        })}

        {canCreate && (
          <button className="deck-new" onClick={() => setCreating(true)}>
            <span className="deck-new-icon">
              <Icon name="plus" size={20} />
            </span>
            <strong>{t('home.newDeckTitle')}</strong>
            <span>{t(`decks.createHint.${tab}`)}</span>
          </button>
        )}
      </div>

      {creating && canCreate && (
        <DeckForm
          template={tab}
          onCreated={(deck) =>
            onNavigate({ name: 'decks', tab: deck.defaultTemplate })
          }
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  )
}

interface DeckDetailProps {
  deckId: string
  onNavigate: (route: Route) => void
  onStudy: (deckId: string) => void
  onBrowse: (deckId: string) => void
}

export function DeckDetail({ deckId, onNavigate, onStudy, onBrowse }: DeckDetailProps) {
  const { data, update, resetDeckProgress } = useStore()
  const { t } = useI18n()
  const launchKanjiWordsStudy = useKanjiWordsStudy()
  const studyableKanji = useMemo(() => studyableKanjiSet(data.cards), [data.cards])
  const [adding, setAdding] = useState(false)
  const [editingDeck, setEditingDeck] = useState(false)
  const [editingCard, setEditingCard] = useState<Card | null>(null)
  const [previewCard, setPreviewCard] = useState<Card | null>(null)
  const [deletingCard, setDeletingCard] = useState<Card | null>(null)
  const [deletingDeck, setDeletingDeck] = useState(false)
  const [mergingDeck, setMergingDeck] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const deck = data.decks.find((item) => item.id === deckId)
  const now = Date.now()
  const cards = data.cards
    .filter((card) => card.deckId === deckId)
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)

  const {
    query,
    setQuery,
    activeTags,
    setActiveTags,
    statusFilter,
    setStatusFilter,
    tagsExpanded,
    setTagsExpanded,
    sortedTags,
    filtered,
  } = useDeckCardFilters(cards, now, t)

  if (!deck) {
    return (
      <div className="page">
        <button className="back-btn" onClick={() => onNavigate({ name: 'decks' })}>
          <Icon name="chevron-left" size={16} /> {t('deckDetail.back')}
        </button>
        <p className="empty-note">{t('deckDetail.notFound')}</p>
      </div>
    )
  }

  const isKanji = isKanjiTemplate(deck.defaultTemplate)
  const protectedDeck = isProtectedDeck(deck)
  const title = deckTitle(deck, t)
  const listRoute: Route = { name: 'decks', tab: deck.defaultTemplate }
  const listLabel = t('deckDetail.back')

  const stat = deckStat(data.cards, deckId, now)
  const newCount = Math.min(
    stat.fresh,
    remainingNewForDeck(data.history, deck, data.settings, now),
  )
  const dueCount = Math.min(
    stat.due,
    remainingReviewForDeck(data.history, deck, now, data.settings.dayStartHour),
  )
  const canStudy = dueCount + newCount > 0 || stat.learned > 0
  const studyLabel =
    dueCount + newCount > 0 ? t('deckDetail.study') : t('deckDetail.practice')
  const watermark = (deck.nameJp || deck.name || '言').slice(0, 1)

  const deleteDeck = () => {
    update((current) => trashDeck(current, deckId))
    onNavigate(listRoute)
  }

  const resetDeck = () => {
    resetDeckProgress(deckId)
  }

  const changeMode = (mode: 'reading' | 'writing') => {
    update((current) => ({
      ...current,
      decks: current.decks.map((item) =>
        item.id === deckId
          ? {
              ...item,
              settings: { ...getDeckSettings(item), studyMode: mode },
            }
          : item,
      ),
    }))
  }

  return (
    <div className="page">
      <button className="back-btn" onClick={() => onNavigate(listRoute)}>
        <Icon name="chevron-left" size={16} /> {listLabel}
      </button>

      <section className="deck-hero" style={{ '--accent': deck.accent } as CSSProperties}>
        <span className="deck-hero-watermark" aria-hidden="true">
          {watermark}
        </span>
        <div className="deck-hero-copy">
          <div className="eyebrow">
            {deck.builtin
              ? isKanji
                ? t('deckDetail.eyebrow.builtinKanji')
                : t('deckDetail.eyebrow.builtinKana')
              : isKanji
                ? t('deckDetail.eyebrow.kanji')
                : t('deckDetail.eyebrow.custom')}
          </div>
          <h1>
            {title}
            {deck.nameJp && <span className="title-jp">{deck.nameJp}</span>}
          </h1>
          <p className="deck-hero-desc">
            {deckDescription(deck, t) || t('deckDetail.noDescription')}
          </p>

          <div className="stat-chips">
            <span className="stat-chip">
              {t('deckDetail.learnedOf', { learned: stat.learned, total: stat.total })}
            </span>
            <span className="stat-chip">{t('deckDetail.dueCount', { n: dueCount })}</span>
            <span className="stat-chip">{t('deckDetail.newToday', { n: newCount })}</span>
          </div>

          {!protectedDeck && (
            <div className="mode-row">
              <span className="mode-row-label">{t('deckDetail.mode')}</span>
              <ModeSwitch
                value={effectiveStudyMode(deck, data.settings.studyMode)}
                onChange={changeMode}
              />
            </div>
          )}

          <div className="deck-hero-actions">
            <button className="btn btn-primary" onClick={() => onStudy(deck.id)} disabled={!canStudy}>
              {studyLabel}
              <Icon name="arrow-right" size={17} />
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => onBrowse(deck.id)}
              disabled={cards.length === 0}
              title={t('deckDetail.browseTitle')}
            >
              <Icon name="eye" size={17} />
              {t('deckDetail.browse')}
            </button>
            {!protectedDeck && (
              <button className="btn btn-ghost" onClick={() => setAdding(true)}>
                <Icon name="plus" size={17} />
                {isKanji ? t('deckDetail.addKanji') : t('deckDetail.addCard')}
              </button>
            )}
            {!protectedDeck && (
              <button
                className="icon-btn bordered"
                onClick={() => setEditingDeck(true)}
                title={t('deckDetail.editDeck')}
                aria-label={t('deckDetail.editDeck')}
              >
                <Icon name="square-pen" size={17} />
              </button>
            )}
            <button
              className="icon-btn bordered"
              onClick={() => setSettingsOpen(true)}
              title={t('deckSettings.title')}
              aria-label={t('deckSettings.title')}
            >
              <Icon name="sliders" size={17} />
            </button>
            {!protectedDeck && (
              <button
                className="icon-btn bordered"
                onClick={() => setMergingDeck(true)}
                title={t('deckMerge.title')}
                aria-label={t('deckMerge.title')}
              >
                <Icon name="layers" size={17} />
              </button>
            )}
            <button
              className="icon-btn bordered"
              onClick={() => setResetting(true)}
              title={t('deckDetail.resetProgress')}
              aria-label={t('deckDetail.resetProgress')}
            >
              <Icon name="rotate" size={17} />
            </button>
            {!protectedDeck && (
              <button
                className="icon-btn bordered danger"
                onClick={() => setDeletingDeck(true)}
                title={t('deckDetail.deleteDeck')}
                aria-label={t('deckDetail.deleteDeck')}
              >
                <Icon name="trash" size={17} />
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="section-head list-head">
        <h2>
          {isKanji ? t('deckDetail.cardsKanji') : t('deckDetail.cardsCards')}{' '}
          <span className="count">
            {t('deckDetail.countOf', { shown: filtered.length, total: cards.length })}
          </span>
        </h2>
        <label className="search">
          <Icon name="search" size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('deckDetail.searchPlaceholder')}
            aria-label={t('deckDetail.searchAria')}
          />
        </label>
      </div>

      {filtered.length === 0 && cards.length > 0 && (
        <div className="filter-bar">
          <button className="btn btn-ghost btn-small" onClick={() => setQuery('')}>
            <Icon name="x" size={14} /> {t('deckDetail.resetSearch')}
          </button>
        </div>
      )}

      {sortedTags.length > 0 && (
        <div className="filter-bar filter-bar--tags">
          <span className="filter-label">{t('deckDetail.tags')}</span>
          <div className={`tag-filter-wrap ${tagsExpanded ? 'expanded' : ''}`}>
            {sortedTags.map((tag, index) => {
              const active = activeTags.has(tag)
              const hidden = !tagsExpanded && index >= MAX_TAGS_COLLAPSED
              if (hidden) return null
              return (
                <button
                  key={tag}
                  type="button"
                  className={`tag-filter-btn ${active ? 'active' : ''}`}
                  onClick={() => {
                    const next = new Set(activeTags)
                    if (next.has(tag)) next.delete(tag)
                    else next.add(tag)
                    setActiveTags(next)
                  }}
                >
                  {tag}
                </button>
              )
            })}
            {sortedTags.length > MAX_TAGS_COLLAPSED && !tagsExpanded && (
              <button
                type="button"
                className="tag-filter-btn tag-filter-more"
                onClick={() => setTagsExpanded(true)}
              >
                {t('deckDetail.moreTags', { n: sortedTags.length - MAX_TAGS_COLLAPSED })}
              </button>
            )}
            {sortedTags.length > MAX_TAGS_COLLAPSED && tagsExpanded && (
              <button
                type="button"
                className="tag-filter-btn tag-filter-less"
                onClick={() => setTagsExpanded(false)}
              >
                {t('deckDetail.collapse')}
              </button>
            )}
          </div>
          {activeTags.size > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => setActiveTags(new Set())}
            >
              {t('deckDetail.clearTags')}
            </button>
          )}
        </div>
      )}

      <div className="filter-bar filter-bar--status">
        <span className="filter-label">{t('deckDetail.status')}</span>
        <button
          type="button"
          className={`status-filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
          onClick={() => setStatusFilter('all')}
        >
          {t('deckDetail.statusAll')}
        </button>
        <button
          type="button"
          className={`status-filter-btn ${statusFilter === 'new' ? 'active' : ''}`}
          onClick={() => setStatusFilter('new')}
        >
          {t('deckDetail.statusNew')}
        </button>
        <button
          type="button"
          className={`status-filter-btn ${statusFilter === 'due' ? 'active' : ''}`}
          onClick={() => setStatusFilter('due')}
        >
          {t('deckDetail.statusDue')}
        </button>
        <button
          type="button"
          className={`status-filter-btn ${statusFilter === 'learned' ? 'active' : ''}`}
          onClick={() => setStatusFilter('learned')}
        >
          {t('deckDetail.statusLearned')}
        </button>
      </div>

      {protectedDeck && (
        <p className="builtin-note">
          <Icon name="lock" size={14} /> {t('deckDetail.builtinNote')}
        </p>
      )}

      {filtered.length === 0 ? (
        <p className="empty-note">
          {cards.length === 0
            ? isKanji
              ? t('deckDetail.emptyKanji')
              : t('deckDetail.emptyCards')
            : activeTags.size > 0 || statusFilter !== 'all' || query
              ? t('deckDetail.noMatchFilters')
              : t('deckDetail.noMatch')}
        </p>
      ) : (
        <div className="card-list">
          {filtered.map((card) => {
            const statusClass = !card.srs.introduced
              ? 'badge badge-soft'
              : card.srs.due <= now
                ? 'badge'
                : 'badge badge-muted'
            const note = cardNote(card, deck, t)
            const cardIsKanji = isKanjiTemplate(card.template)
            const canStudyKanji =
              cardIsKanji &&
              Boolean(launchKanjiWordsStudy) &&
              studyableKanji.has(card.front.trim())
            return (
              <div
                className={`card-row${cardIsKanji ? ' card-row--kanji' : ''}`}
                key={card.id}
              >
                <div className="row-front">
                  <button
                    type="button"
                    className="icon-btn row-speak"
                    onClick={() => speakJa(cardSpeakText(card))}
                    title={t('session.listen')}
                    aria-label={t('session.listen')}
                  >
                    <Icon name="speaker" size={16} />
                  </button>
                  {cardIsKanji && (
                    <div
                      className="row-study-actions"
                      role="group"
                      aria-label={t('kanjiForm.studyGroupAria')}
                    >
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => launchKanjiWordsStudy?.(card.front.trim(), 'reading')}
                        disabled={!canStudyKanji}
                        title={t('kanjiForm.studyReading')}
                        aria-label={t('kanjiForm.studyReading')}
                      >
                        <Icon name="book" size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => launchKanjiWordsStudy?.(card.front.trim(), 'writing')}
                        disabled={!canStudyKanji}
                        title={t('kanjiForm.studyWriting')}
                        aria-label={t('kanjiForm.studyWriting')}
                      >
                        <Icon name="pencil" size={16} />
                      </button>
                    </div>
                  )}
                  <FitText
                    className="row-jp"
                    text={card.front}
                    maxFontSize={27}
                    minFontSize={9}
                    title={card.front}
                  />
                </div>
                <div className="row-info">
                  <div className="row-main">
                    <span className="row-template">
                      {cardTemplateName(t, card.template)}
                    </span>
                    {(cardIsKanji
                      ? [
                          cardMeaning(card, t),
                          card.readings
                            .map((item) => item.kana)
                            .filter(Boolean)
                            .join('、'),
                        ]
                      : [card.reading, cardMeaning(card, t)]
                    )
                      .filter(Boolean)
                      .join('  ·  ') || '—'}
                  </div>
                  {!cardIsKanji && note && <div className="row-note">{note}</div>}
                  {card.tags.length > 0 && (
                    <div className="row-tags">
                      {card.tags.map((tag) => (
                        <span key={tag} className="row-tag">{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
                <span className={statusClass}>{dueLabel(card.srs.due, card.srs.introduced, now)}</span>
                <div className="row-actions">
                  <span className="row-action-divider" aria-hidden="true" />
                  <button
                    className="icon-btn"
                    onClick={() => setPreviewCard(card)}
                    title={t('browser.preview')}
                    aria-label={`${t('browser.preview')}: ${card.front}`}
                  >
                    <Icon name="eye" size={16} />
                  </button>
                  {!protectedDeck && (
                    <>
                      <button
                        className="icon-btn"
                        onClick={() => setEditingCard(card)}
                        title={t('deckDetail.edit')}
                        aria-label={t('deckDetail.editCardAria')}
                      >
                        <Icon name="square-pen" size={16} />
                      </button>
                      <button
                        className="icon-btn danger"
                        onClick={() => setDeletingCard(card)}
                        title={t('deckDetail.delete')}
                        aria-label={t('deckDetail.deleteCardAria')}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!protectedDeck && (
        <p className="list-total">
          {t(isKanji ? 'deckDetail.kanjiInDeck' : 'deckDetail.cardsInDeck', { n: cards.length })}
        </p>
      )}

      {adding && (
        <CardForm
          deckId={deck.id}
          initialTemplate={deck.defaultTemplate}
          onClose={() => setAdding(false)}
        />
      )}
      {editingCard && (
        <CardForm
          deckId={deck.id}
          card={editingCard}
          onClose={() => setEditingCard(null)}
        />
      )}
      {editingDeck && <DeckForm deck={deck} onClose={() => setEditingDeck(false)} />}

      {previewCard && (
        <CardPreview
          card={previewCard}
          deck={deck}
          onClose={() => setPreviewCard(null)}
        />
      )}

      {deletingCard && (
        <ConfirmDialog
          title={t('deckDetail.deleteCardTitle')}
          text={t('deckDetail.deleteCardText', { front: deletingCard.front })}
          confirmLabel={t('deckDetail.delete')}
          danger
          onClose={() => setDeletingCard(null)}
          onConfirm={() => {
            update((current) => trashCards(current, [deletingCard.id]))
          }}
        />
      )}

      {deletingDeck && (
        <ConfirmDialog
          title={t('deckDetail.deleteDeckTitle')}
          text={t('deckDetail.deleteDeckText', { name: title })}
          confirmLabel={t('deckDetail.deleteDeckConfirm')}
          danger
          onClose={() => setDeletingDeck(false)}
          onConfirm={deleteDeck}
        />
      )}

      {mergingDeck && (
        <MergeDecksDialog
          source={deck}
          onClose={() => setMergingDeck(false)}
          onMerged={(targetId) => onNavigate({ name: 'deck', deckId: targetId })}
        />
      )}

      {resetting && (
        <ConfirmDialog
          title={t('deckDetail.resetTitle')}
          text={t('deckDetail.resetText')}
          confirmLabel={t('common.reset')}
          onClose={() => setResetting(false)}
          onConfirm={resetDeck}
        />
      )}

      {settingsOpen && (
        <DeckSettingsForm deck={deck} onClose={() => setSettingsOpen(false)} />
      )}
    </div>
  )
}
