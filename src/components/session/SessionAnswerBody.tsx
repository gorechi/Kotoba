import type { Card, StudyScript } from '../../types'
import type { AnswerDiffSegment } from '../../lib/answer-check'
import { useI18n } from '../../lib/i18n-react'
import { phrasePolitenessLabelKey } from '../../lib/phrase-card'
import { FitText } from '../FitText'
import { CardFormsView } from '../CardFormsView'
import { ReadingTypeBadge } from '../ReadingTypeBadge'

interface SessionAnswerBodyProps {
  card: Card
  writing: boolean
  isPhrase: boolean
  isKanji: boolean
  frontPrimary: string
  frontFuriganaReading: string
  meaningText: string
  transcriptionDiff: AnswerDiffSegment[] | null
  cardShowsForms: boolean
  studyScript: StudyScript
}

/** Оборот учебной карточки: фраза, кандзи или слово в обычном формате. */
export function SessionAnswerBody({
  card,
  writing,
  isPhrase,
  isKanji,
  frontPrimary,
  frontFuriganaReading,
  meaningText,
  transcriptionDiff,
  cardShowsForms,
  studyScript,
}: SessionAnswerBodyProps) {
  const { t } = useI18n()

  if (isPhrase) {
    return (
      <div className={`answer phrase-answer${writing ? ' answer-writing' : ''}`}>
        {writing && <div className="phrase-answer-front">{frontPrimary}</div>}
        {card.reading && (
          <div className="answer-reading">{card.reading}</div>
        )}
        {meaningText && (
          <div className="answer-meaning">{meaningText}</div>
        )}
        <div className="phrase-answer-meta">
          <div className="phrase-answer-detail">
            <span>{t('phraseForm.politeness')}:{' '}</span>
            <strong>
              {t(phrasePolitenessLabelKey(card.politeness ?? 'neutral'))}
            </strong>
          </div>
          {card.situation && (
            <div className="phrase-answer-detail">
              <span>{t('phraseForm.situation')}:{' '}</span>
              <strong>{card.situation}</strong>
            </div>
          )}
        </div>
        {card.note && <p className="answer-note">{card.note}</p>}
      </div>
    )
  }

  if (isKanji) {
    return (
      <div className={`answer kanji-answer${writing ? ' answer-writing' : ''}`}>
        {writing && (
          <div className="face-furigana answer-furigana">
            {frontFuriganaReading}
          </div>
        )}
        {writing && (
          <FitText
            className="answer-jp"
            text={frontPrimary}
            maxFontSize={110}
            minFontSize={20}
          />
        )}
        {meaningText && <div className="answer-meaning">{meaningText}</div>}
        {card.readings.length > 0 && (
          <div className="kanji-readings">
            {card.readings.map((item) => (
              <div className="kanji-reading" key={item.id}>
                {item.kana && <span className="kanji-reading-kana">{item.kana}</span>}
                {item.transcription && (
                  <span className="kanji-reading-transcription">{item.transcription}</span>
                )}
                <ReadingTypeBadge kanji={card.front} reading={item} />
              </div>
            ))}
          </div>
        )}
        {card.note && <p className="answer-note">{card.note}</p>}
        {!writing &&
          !meaningText &&
          card.readings.length === 0 &&
          !card.note && <div className="answer-meaning">{frontPrimary}</div>}
      </div>
    )
  }

  return (
    <div className={`answer${writing ? ' answer-writing' : ''}`}>
      {writing && (
        <div className="face-furigana answer-furigana">
          {frontFuriganaReading}
        </div>
      )}
      {writing && (
        <FitText
          className="answer-jp"
          text={frontPrimary}
          maxFontSize={110}
          minFontSize={20}
        />
      )}
      {card.reading && (
        <div className="answer-reading">
          {transcriptionDiff
            ? transcriptionDiff.map((segment, index) => (
                <span
                  key={index}
                  className={segment.mismatch ? 'answer-diff-mismatch' : undefined}
                >
                  {segment.text}
                </span>
              ))
            : card.reading}
        </div>
      )}
      {meaningText && <div className="answer-meaning">{meaningText}</div>}
      {card.note && <p className="answer-note">{card.note}</p>}
      {cardShowsForms && (
        <CardFormsView card={card} compact scriptMode={studyScript} />
      )}
      {!writing &&
        !cardShowsForms &&
        !card.reading &&
        !meaningText &&
        !card.note && <div className="answer-meaning">{frontPrimary}</div>}
    </div>
  )
}
