import { useEffect, useRef, useState } from 'react'
import type { TextSentence } from '../lib/sentences'
import { useI18n } from '../lib/i18n-react'
import { speakJa } from '../lib/tts'
import { Icon } from './Icon'

interface TranslationWorkspaceProps {
  sentences: TextSentence[]
  translationFor: (sentence: TextSentence) => string
  onDraftChange: (sentence: TextSentence, value: string) => void
  onOpen: (index: number) => void
}

interface TranslationRowProps {
  sentence: TextSentence
  translation: string
  index: number
  onDraftChange: (value: string) => void
  onOpen: () => void
  onNext: () => void
}

function TranslationRow({
  sentence,
  translation,
  index,
  onDraftChange,
  onOpen,
  onNext,
}: TranslationRowProps) {
  const { t } = useI18n()
  const [value, setValue] = useState(translation)
  const draftRef = useRef(onDraftChange)
  const lastSavedRef = useRef(translation)
  const valueRef = useRef(value)
  const focusedRef = useRef(false)
  draftRef.current = onDraftChange
  valueRef.current = value

  useEffect(() => {
    if (focusedRef.current) return
    setValue(translation)
    lastSavedRef.current = translation
  }, [translation])

  useEffect(() => {
    if (value === lastSavedRef.current) return
    const timer = window.setTimeout(() => {
      lastSavedRef.current = value
      draftRef.current(value)
    }, 700)
    return () => window.clearTimeout(timer)
  }, [value])

  const flush = () => {
    if (valueRef.current === lastSavedRef.current) return
    lastSavedRef.current = valueRef.current
    draftRef.current(valueRef.current)
  }

  useEffect(
    () => () => {
      if (valueRef.current === lastSavedRef.current) return
      draftRef.current(valueRef.current)
    },
    [],
  )

  return (
    <div className="translation-workspace-row">
      <div className="translation-workspace-jp">
        <span className="translation-workspace-number">{index + 1}</span>
        <div className="translation-workspace-copy">
          <p className="translation-workspace-text">{sentence.text}</p>
          <div className="translation-workspace-actions">
            <button
              type="button"
              className="translation-edit"
              onClick={() => void speakJa(sentence.text)}
              title={t('texts.speakSentence')}
              aria-label={t('texts.speakSentence')}
            >
              <Icon name="speaker" size={14} />
              {t('texts.speakSentence')}
            </button>
            <button
              type="button"
              className="translation-edit"
              onClick={() => {
                flush()
                onOpen()
              }}
            >
              <Icon name="pencil" size={14} />
              {t('texts.studySentence')}
            </button>
          </div>
        </div>
      </div>

      <textarea
        className="translation-workspace-input"
        data-translation-index={index}
        aria-label={`${t('texts.translationLabel')} ${index + 1}`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onFocus={() => {
          focusedRef.current = true
        }}
        onBlur={() => {
          focusedRef.current = false
          flush()
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          if (
            event.key === 'Enter' &&
            !event.shiftKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey
          ) {
            event.preventDefault()
            flush()
            onNext()
          }
        }}
        placeholder={t('texts.translationPlaceholder')}
        rows={3}
      />
    </div>
  )
}

export function TranslationWorkspace({
  sentences,
  translationFor,
  onDraftChange,
  onOpen,
}: TranslationWorkspaceProps) {
  const { t } = useI18n()
  const workspaceRef = useRef<HTMLDivElement>(null)
  const translatedCount = sentences.filter((sentence) =>
    translationFor(sentence),
  ).length
  const firstUntranslatedIndex = sentences.findIndex(
    (sentence) => !translationFor(sentence),
  )
  const percent = sentences.length
    ? Math.round((translatedCount / sentences.length) * 100)
    : 0

  const focusRow = (index: number) => {
    const input = workspaceRef.current?.querySelector<HTMLTextAreaElement>(
      `[data-translation-index="${index}"]`,
    )
    if (!input) return
    input.focus()
    input.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  }

  return (
    <div className="translation-workspace" ref={workspaceRef}>
      <div className="translation-toolbar">
        <div className="translation-progress">
          <div className="translation-progress-head">
            <span>
              {t('texts.translationProgress', {
                done: translatedCount,
                total: sentences.length,
              })}
            </span>
            {firstUntranslatedIndex >= 0 ? (
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={() => focusRow(firstUntranslatedIndex)}
              >
                <Icon name="pencil" size={14} />
                {t('texts.continueTranslation')}
              </button>
            ) : (
              <span className="translation-complete">
                {t('texts.translationDone')}
              </span>
            )}
          </div>
          <div
            className="translation-progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <span style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>

      <p className="translation-workspace-hint">
        {t('texts.workspaceShortcut')}
      </p>

      <div className="translation-workspace-head" aria-hidden="true">
        <span>{t('texts.original')}</span>
        <span>{t('texts.translationLabel')}</span>
      </div>

      <div className="translation-workspace-list">
        {sentences.map((sentence, index) => (
          <TranslationRow
            key={`${sentence.start}-${sentence.end}`}
            sentence={sentence}
            translation={translationFor(sentence)}
            index={index}
            onDraftChange={(value) => onDraftChange(sentence, value)}
            onOpen={() => onOpen(index)}
            onNext={() => focusRow(index + 1)}
          />
        ))}
      </div>
    </div>
  )
}
