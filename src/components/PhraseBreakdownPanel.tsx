import type { Card } from '../types'
import type { PhraseBreakdownToken } from '../lib/phrase-breakdown'
import type { TextCardProposal } from '../lib/text-card'
import { cardMeaning } from '../lib/content'
import { useI18n } from '../lib/i18n-react'
import { Icon } from './Icon'

interface PhraseBreakdownPanelProps {
  tokens: PhraseBreakdownToken[]
  loading?: boolean
  onPreview: (card: Card) => void
  onCreate: (proposal: TextCardProposal) => void
}

function TokenInfo({
  token,
  meaning,
  missing = false,
}: {
  token: PhraseBreakdownToken
  meaning?: string
  missing?: boolean
}) {
  const { t } = useI18n()
  const meta = [
    token.readingKana,
    token.readingTranscription,
    token.posKey ? t(token.posKey) : '',
    meaning ?? '',
  ].filter(Boolean)

  return (
    <span className="phrase-breakdown-info">
      <span className="phrase-breakdown-head">
        <strong className="phrase-breakdown-surface">{token.surface}</strong>
        {token.lemma && token.lemma !== token.surface && (
          <span className="phrase-breakdown-lemma">{token.lemma}</span>
        )}
      </span>
      {meta.length > 0 && (
        <span className="phrase-breakdown-meta">
          {token.readingKana && (
            <span className="phrase-breakdown-reading">
              {token.readingKana}
            </span>
          )}
          {token.readingTranscription && (
            <span className="phrase-breakdown-transcription">
              {token.readingTranscription}
            </span>
          )}
          {token.posKey && (
            <span className="phrase-breakdown-pos">{t(token.posKey)}</span>
          )}
          {meaning && (
            <span className="phrase-breakdown-meaning">{meaning}</span>
          )}
        </span>
      )}
      {missing && (
        <span className="phrase-breakdown-missing">
          {t('phraseBreakdown.missing')}
        </span>
      )}
    </span>
  )
}

/** Правая панель со словами фразы и статусом их карточек. */
export function PhraseBreakdownPanel({
  tokens,
  loading = false,
  onPreview,
  onCreate,
}: PhraseBreakdownPanelProps) {
  const { t } = useI18n()

  return (
    <section className="forms-panel phrase-breakdown-panel">
      <div className="forms-panel-head">
        <div>
          <h3>{t('phraseBreakdown.title')}</h3>
          <p className="field-hint">{t('phraseBreakdown.hint')}</p>
        </div>
      </div>
      {loading && tokens.length === 0 ? (
        <p
          className="field-hint phrase-breakdown-loading"
          role="status"
          aria-busy="true"
        >
          {t('phraseBreakdown.loading')}
        </p>
      ) : tokens.length === 0 ? (
        <p className="field-hint">{t('phraseBreakdown.empty')}</p>
      ) : (
        <div className="phrase-breakdown-list">
          {tokens.map((token) => {
            if (token.card) {
              return (
                <button
                  type="button"
                  className="phrase-breakdown-item"
                  key={token.id}
                  onClick={() => onPreview(token.card as Card)}
                  title={t('phraseBreakdown.open')}
                  aria-label={`${t('phraseBreakdown.open')}: ${token.surface}`}
                >
                  <TokenInfo
                    token={token}
                    meaning={cardMeaning(token.card, t)}
                  />
                  <Icon name="eye" size={14} />
                </button>
              )
            }
            if (token.canCreate && token.proposal) {
              const proposal = token.proposal
              return (
                <button
                  type="button"
                  className="phrase-breakdown-item phrase-breakdown-item--missing"
                  key={token.id}
                  onClick={() => onCreate(proposal)}
                  title={t('phraseBreakdown.create')}
                  aria-label={`${t('phraseBreakdown.create')}: ${token.surface}`}
                >
                  <TokenInfo token={token} missing />
                  <span className="phrase-breakdown-action">
                    <Icon name="plus" size={14} />
                    {t('phraseBreakdown.create')}
                  </span>
                </button>
              )
            }
            return (
              <div
                className="phrase-breakdown-item phrase-breakdown-item--static"
                key={token.id}
              >
                <TokenInfo token={token} />
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
