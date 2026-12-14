import { useEffect, useRef, useState } from 'react'
import {
  analyzeWordHint,
  type HintTranscription,
  type WordHint as WordHintData,
  type WordHintReading,
} from '../lib/analysis'
import { useI18n } from '../lib/i18n-react'

interface WordHintProps {
  sentence: string
  start: number
  end: number
  transcription: HintTranscription
  showSurface?: boolean
  showTitle?: boolean
  expandFragment?: boolean
  delayMs?: number
  onResolve?: (hint: WordHintData) => void
}

const VERB_CLASS_LABELS: Record<string, string> = {
  godan: 'verbForm.classGodan',
  ichidan: 'verbForm.classIchidan',
  suru: 'verbForm.classSuru',
  kuru: 'verbForm.classKuru',
  irregular: 'wordHint.classIrregular',
  mixed: 'wordHint.classMixed',
}

const ADJECTIVE_CLASS_LABELS: Record<string, string> = {
  i: 'adjectiveForm.classI',
  na: 'adjectiveForm.classNa',
  mixed: 'wordHint.classMixed',
}

function Reading({ reading }: { reading: WordHintReading }) {
  return (
    <span className="word-hint-reading">
      <span className="word-hint-kana">{reading.kana}</span>
      <span className="word-hint-transcription">{reading.transcription}</span>
    </span>
  )
}

/** Справочная подсказка о слове: часть речи, лемма, чтение и форма. */
export function WordHint({
  sentence,
  start,
  end,
  transcription,
  showSurface = false,
  showTitle = true,
  expandFragment = true,
  delayMs = 0,
  onResolve,
}: WordHintProps) {
  const { t } = useI18n()
  const [hint, setHint] = useState<WordHintData | null>(null)
  const [loading, setLoading] = useState(false)
  const onResolveRef = useRef(onResolve)
  onResolveRef.current = onResolve

  useEffect(() => {
    let cancelled = false
    let timer: number | undefined
    setHint(null)
    setLoading(true)

    const run = () => {
      void analyzeWordHint(sentence, start, end, {
        transcription,
        ...(expandFragment ? {} : { expandFragment: false }),
      })
        .then((result) => {
          if (cancelled) return
          setHint(result)
          onResolveRef.current?.(result)
        })
        .catch(() => {
          if (!cancelled) {
            setHint({
              status: 'unknown',
              surface: sentence.slice(start, end).trim(),
            })
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }

    if (delayMs > 0) {
      timer = window.setTimeout(run, delayMs)
    } else {
      run()
    }

    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [delayMs, end, expandFragment, sentence, start, transcription])

  if (loading && !hint) {
    return (
      <div className="word-hint" aria-busy="true">
        {showTitle && <div className="word-hint-title">{t('wordHint.title')}</div>}
        <p className="word-hint-note">{t('wordHint.loading')}</p>
      </div>
    )
  }

  if (!hint) return null

  const header =
    showTitle || (showSurface && hint.surface) ? (
      <div className="word-hint-head">
        {showTitle && <span className="word-hint-title">{t('wordHint.title')}</span>}
        {showSurface && hint.surface && (
          <strong className="word-hint-surface">{hint.surface}</strong>
        )}
      </div>
    ) : null

  if (hint.status === 'unknown') {
    return (
      <div className="word-hint">
        {header}
        <p className="word-hint-note">{t('wordHint.notFound')}</p>
      </div>
    )
  }

  if (hint.status === 'kanji') {
    const readings = (items: WordHintReading[]) => (
      <span className="word-hint-readings">
        {items.map((item, index) => (
          <span className="word-hint-reading-item" key={`${item.kana}-${index}`}>
            <Reading reading={item} />
          </span>
        ))}
      </span>
    )
    return (
      <div className="word-hint">
        {header}
        {hint.on.length > 0 && (
          <div className="word-hint-row">
            <span className="word-hint-label">{t('wordHint.on')}</span>
            <span className="word-hint-value">{readings(hint.on)}</span>
          </div>
        )}
        {hint.kun.length > 0 && (
          <div className="word-hint-row">
            <span className="word-hint-label">{t('wordHint.kun')}</span>
            <span className="word-hint-value">{readings(hint.kun)}</span>
          </div>
        )}
      </div>
    )
  }

  const classKey =
    hint.verbClass && hint.kinds.includes('verb')
      ? VERB_CLASS_LABELS[hint.verbClass]
      : hint.adjectiveClass &&
          (hint.kinds.includes('adjective') ||
            hint.kinds.includes('naAdjective'))
        ? ADJECTIVE_CLASS_LABELS[hint.adjectiveClass]
        : undefined
  const readingToShow =
    hint.lemma !== hint.surface
      ? hint.formReading
      : hint.formReading ?? hint.lemmaReading

  return (
    <div className="word-hint">
      {header}
      <div className="word-hint-row">
        <span className="word-hint-label">{t('wordHint.pos')}</span>
        <span className="word-hint-value">
          <span className="word-hint-kinds">
            {hint.kinds.map((kind) => (
              <span
                key={kind}
                className={`word-hint-kind${
                  hint.likelyKind === kind ? ' is-likely' : ''
                }`}
              >
                {t(`pos.${kind}`)}
              </span>
            ))}
          </span>
          {classKey && (
            <span className="word-hint-class">{t(classKey)}</span>
          )}
        </span>
      </div>

      {hint.lemma !== hint.surface && (
        <div className="word-hint-row">
          <span className="word-hint-label">{t('wordHint.lemma')}</span>
          <span className="word-hint-value">
            <span className="word-hint-lemma">{hint.lemma}</span>
            {hint.lemmaReading && (
              <Reading reading={hint.lemmaReading} />
            )}
          </span>
        </div>
      )}

      <div className="word-hint-row">
        <span className="word-hint-label">
          {hint.lemma !== hint.surface && hint.formReading
            ? t('wordHint.formReading')
            : t('wordHint.reading')}
        </span>
        <span className="word-hint-value">
          {readingToShow ? (
            <Reading reading={readingToShow} />
          ) : (
            <span className="word-hint-none">{t('browser.noValue')}</span>
          )}
        </span>
      </div>

      {hint.formLabelKey && (
        <div className="word-hint-row">
          <span className="word-hint-label">{t('wordHint.form')}</span>
          <span className="word-hint-value">
            <span className="word-hint-form">{t(hint.formLabelKey)}</span>
          </span>
        </div>
      )}
    </div>
  )
}
