import { useMemo, useState } from 'react'
import type { Card, Deck } from '../types'
import { useI18n } from '../lib/i18n-react'
import { useStore } from '../state/store'
import { cardMeaning, cardSpeakText, deckTitle } from '../lib/content'
import { cardSurfaces } from '../lib/card-display'
import {
  furiganaReadingForCard,
  furiganaVisible,
} from '../lib/furigana'
import { buildKnownCharacterIndex } from '../lib/known-characters'
import {
  WORD_LIKE_USER_TEMPLATES,
  cardTemplateName,
  isKanjiTemplate,
  isPhraseTemplate,
  isWordLikeTemplate,
  templateUsesGeneratedForms,
} from '../lib/card-templates'
import { phrasePolitenessLabelKey } from '../lib/phrase-card'
import { linkedWordsForKanji, kanjiCardsForWord } from '../lib/card-links'
import { STATUS_LABEL_KEY, cardStatus } from '../lib/card-browser'
import { dueLabel, formatDate } from '../lib/utils'
import { speakJa } from '../lib/tts'
import { FuriganaText } from './FuriganaText'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { ReadingTypeBadge } from './ReadingTypeBadge'
import { CardFormsView } from './CardFormsView'
import { CardForm } from './CardForm'
import { PhraseBreakdownPanel } from './PhraseBreakdownPanel'
import { WordKanjiPanel } from './WordKanjiPanel'
import { usePhraseBreakdown } from './usePhraseBreakdown'
import { useKanjiWordsStudy } from '../lib/study-launch'
import type { TextCardProposal } from '../lib/text-card'

interface CardPreviewProps {
  card: Card
  deck?: Deck
  onClose: () => void
  /** Показывает действие «Редактировать» в подвале. */
  onEdit?: () => void
}

/** Модалка просмотра карточки — общая для «Карточек» и экрана колоды. */
export function CardPreview({ card, deck, onClose, onEdit }: CardPreviewProps) {
  const { t } = useI18n()
  const { data } = useStore()
  const launchKanjiWordsStudy = useKanjiWordsStudy()
  const [furiganaOpen, setFuriganaOpen] = useState(false)
  const [kanjiPreview, setKanjiPreview] = useState<Card | null>(null)
  const [createKanji, setCreateKanji] = useState<string | null>(null)
  const [createBreakdownToken, setCreateBreakdownToken] =
    useState<TextCardProposal | null>(null)
  const now = Date.now()
  const script = data.settings.studyScript
  const furiganaMode = data.settings.furigana ?? 'off'
  const furiganaActive = furiganaVisible(furiganaMode, furiganaOpen)
  const furiganaUnknownOnly = data.settings.furiganaUnknownOnly === true
  const knownCharacters = useMemo(
    () =>
      furiganaUnknownOnly ? buildKnownCharacterIndex(data.cards, Date.now()) : undefined,
    [furiganaUnknownOnly, data.cards],
  )
  const surfaces = cardSurfaces(card, script)
  const frontReading = furiganaActive
    ? furiganaReadingForCard(card, surfaces.primary)
    : ''
  const hasForms = templateUsesGeneratedForms(card.template)
  const isKanji = isKanjiTemplate(card.template)
  const isPhrase = isPhraseTemplate(card.template)
  const linkedWords = isKanji
    ? linkedWordsForKanji(data.cards, card.front)
    : []
  const canStudyLinkedWords =
    Boolean(launchKanjiWordsStudy) &&
    linkedWords.some((item) => !item.suspended)
  const wordKanjiLinks = isWordLikeTemplate(card.template)
    ? kanjiCardsForWord(
        data.cards,
        card.kanjiForm || card.front,
        card.deckId,
      )
    : []
  const breakdownText =
    isPhrase
      ? card.front
      : card.template === 'word'
        ? card.kanjiForm || card.front
        : ''
  const breakdown = usePhraseBreakdown(
    breakdownText,
    data.cards,
    data.settings.defaultTranscription,
    card.deckId,
    Boolean(breakdownText.trim()),
    card.id,
  )
  const usesBreakdown = isPhrase
    ? Boolean(breakdownText.trim())
    : card.template === 'word' && breakdown.tokens.length > 1
  const wordPanel = usesBreakdown ? (
    <PhraseBreakdownPanel
      tokens={breakdown.tokens}
      loading={breakdown.loading}
      onPreview={setKanjiPreview}
      onCreate={setCreateBreakdownToken}
    />
  ) : wordKanjiLinks.length > 0 ? (
    <WordKanjiPanel
      links={wordKanjiLinks}
      onPreview={setKanjiPreview}
      onCreate={setCreateKanji}
    />
  ) : null
  const side =
    hasForms || wordPanel ? (
      <div className="side-stack">
        {wordPanel}
        {hasForms && <CardFormsView card={card} panel scriptMode={script} />}
      </div>
    ) : undefined

  return (
    <Modal
      title={t('browser.previewTitle')}
      subtitle={deck ? deckTitle(deck, t) : undefined}
      onClose={onClose}
      className={hasForms ? 'modal-preview-forms' : undefined}
      side={side}
      footer={
        <>
          {onEdit && (
            <button className="btn btn-ghost" onClick={onEdit}>
              <Icon name="square-pen" size={15} />
              {t('search.editCard')}
            </button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>
            {t('common.close')}
          </button>
        </>
      }
    >
      <div className="browser-preview">
        <div
          className={`browser-preview-front${isPhrase ? ' phrase-preview-front' : ''}`}
        >
          <span className={`kana-char${isPhrase ? ' phrase-card-front' : ''}`}>
            {frontReading ? (
              <FuriganaText
                text={surfaces.primary}
                reading={frontReading}
                knownCharacters={knownCharacters}
              />
            ) : (
              surfaces.primary
            )}
          </span>
          {surfaces.secondary && (
            <span className="preview-secondary">{surfaces.secondary}</span>
          )}
          {furiganaMode === 'button' && (
            <button
              type="button"
              className={`furigana-toggle${furiganaOpen ? ' is-on' : ''}`}
              onClick={() => setFuriganaOpen((open) => !open)}
              aria-label={t('furigana.toggle')}
              title={t('furigana.toggle')}
              aria-pressed={furiganaOpen}
            >
              <Icon name="kana" size={13} />
              {t('furigana.toggle')}
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={() => speakJa(cardSpeakText(card))}
            aria-label={t('session.listen')}
            title={t('session.listen')}
          >
            <Icon name="speaker" size={17} />
          </button>
        </div>

        <div className="browser-preview-grid">
          <div>
            <span>{t('cardForm.template')}</span>
            <strong>{cardTemplateName(t, card.template)}</strong>
          </div>
          <div>
            <span>{t('browser.reading')}</span>
            <strong>{card.reading || t('browser.noValue')}</strong>
          </div>
          <div>
            <span>{t(isPhrase ? 'phraseForm.natural' : 'browser.meaning')}</span>
            <strong>{cardMeaning(card, t) || t('browser.noValue')}</strong>
          </div>
          {isPhrase && (
            <div>
              <span>{t('phraseForm.literal')}</span>
              <strong>{card.literal || t('browser.noValue')}</strong>
            </div>
          )}
          {isPhrase && (
            <div>
              <span>{t('phraseForm.politeness')}</span>
              <strong>
                {t(phrasePolitenessLabelKey(card.politeness ?? 'neutral'))}
              </strong>
            </div>
          )}
          <div>
            <span>{t('browser.status')}</span>
            <strong>{t(STATUS_LABEL_KEY[cardStatus(card, now)])}</strong>
          </div>
          <div>
            <span>{t('browser.interval')}</span>
            <strong>
              {card.srs.introduced
                ? `${Math.round(card.srs.interval)} ${t('browser.daysShort')}`
                : t('browser.noValue')}
            </strong>
          </div>
          <div>
            <span>{t('browser.due')}</span>
            <strong>{dueLabel(card.srs.due, card.srs.introduced)}</strong>
          </div>
          <div>
            <span>{t('browser.lapses')}</span>
            <strong>{card.srs.lapses}</strong>
          </div>
          <div>
            <span>{t('browser.created')}</span>
            <strong>{formatDate(card.createdAt)}</strong>
          </div>
        </div>

        {isPhrase && card.situation && (
          <div className="browser-preview-section">
            <span>{t('phraseForm.situation')}</span>
            <p>{card.situation}</p>
          </div>
        )}
        {isPhrase && card.expectedResponse && (
          <div className="browser-preview-section">
            <span>{t('phraseForm.expectedResponse')}</span>
            <p>{card.expectedResponse}</p>
          </div>
        )}
        {card.note && (
          <div className="browser-preview-section">
            <span>{t('browser.note')}</span>
            <p>{card.note}</p>
          </div>
        )}
        {card.mnemonic && (
          <div className="browser-preview-section">
            <span>{t('browser.mnemonic')}</span>
            <p>{card.mnemonic}</p>
          </div>
        )}
        {card.tags.length > 0 && (
          <div className="browser-preview-section">
            <span>{t('browser.tags')}</span>
            <div className="browser-preview-tags">
              {card.tags.map((tag) => (
                <span className="tag-chip" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}
        {card.readings.length > 0 && (
          <div className="browser-preview-section">
            <span>{t('browser.readings')}</span>
            <ul>
              {card.readings.map((item) => (
                <li key={item.id}>
                  {item.kana}
                  <ReadingTypeBadge kanji={card.front} reading={item} />
                </li>
              ))}
            </ul>
          </div>
        )}
        {linkedWords.length > 0 && (
          <div className="browser-preview-section">
            <div className="browser-preview-section-head">
              <span>{t('kanjiForm.words')}</span>
              <div
                className="kanji-study-actions"
                role="group"
                aria-label={t('kanjiForm.studyGroupAria')}
              >
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => {
                    if (launchKanjiWordsStudy?.(card.front.trim(), 'reading')) {
                      onClose()
                    }
                  }}
                  disabled={!canStudyLinkedWords}
                  title={t('kanjiForm.studyReading')}
                  aria-label={t('kanjiForm.studyReading')}
                >
                  <Icon name="book" size={16} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => {
                    if (launchKanjiWordsStudy?.(card.front.trim(), 'writing')) {
                      onClose()
                    }
                  }}
                  disabled={!canStudyLinkedWords}
                  title={t('kanjiForm.studyWriting')}
                  aria-label={t('kanjiForm.studyWriting')}
                >
                  <Icon name="pencil" size={16} />
                </button>
              </div>
            </div>
            <ul>
              {linkedWords.map((item) => {
                const meaning = cardMeaning(item, t)
                return (
                  <li key={item.id}>
                    <span className="browser-preview-word">
                      {item.front}
                      {item.reading ? ` — ${item.reading}` : ''}
                      {meaning ? ` — ${meaning}` : ''}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
      {kanjiPreview && (
        <CardPreview
          card={kanjiPreview}
          deck={data.decks.find(
            (item) => item.id === kanjiPreview.deckId,
          )}
          onClose={() => setKanjiPreview(null)}
        />
      )}
      {createKanji && (
        <CardForm
          deckId={card.deckId}
          allowDeckChange
          deckTemplates={['kanji']}
          initialTemplate="kanji"
          initialFront={createKanji}
          allowedTemplates={['kanji']}
          idPrefix="create-kanji"
          onClose={() => setCreateKanji(null)}
        />
      )}
      {createBreakdownToken && (
        <CardForm
          deckId={card.deckId}
          allowDeckChange
          initialDeckId={
            createBreakdownToken.template === 'kanji'
              ? undefined
              : card.deckId
          }
          deckTemplates={
            createBreakdownToken.template === 'kanji' ? ['kanji'] : undefined
          }
          initialTemplate={createBreakdownToken.template}
          initialFront={createBreakdownToken.front}
          initialKanaForm={createBreakdownToken.kanaForm}
          initialReading={createBreakdownToken.reading}
          initialReadings={createBreakdownToken.readings}
          allowedTemplates={
            createBreakdownToken.template === 'kanji'
              ? ['kanji']
              : WORD_LIKE_USER_TEMPLATES
          }
          idPrefix="create-preview-breakdown-token"
          onClose={() => setCreateBreakdownToken(null)}
        />
      )}
    </Modal>
  )
}
