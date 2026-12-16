import { Fragment, useMemo, type ReactNode } from 'react'
import type { TextToken } from '../lib/analysis/text-tokens'
import {
  buildFurigana,
  containsKanji,
  furiganaReadingForToken,
  normalizeFuriganaReading,
} from '../lib/furigana'

interface FuriganaTextProps {
  text: string
  reading?: string
}

/**
 * Текст с чтением над кандзи. Чтение рисуется через ::before, поэтому
 * textContent остаётся исходным — выделение и смещения в читалке не ломаются.
 */
export function FuriganaText({ text, reading }: FuriganaTextProps) {
  const normalized = reading ? normalizeFuriganaReading(reading) : ''
  const segments = useMemo(
    () => (normalized ? buildFurigana(text, normalized) : null),
    [normalized, text],
  )
  if (!containsKanji(text) || !normalized) return <>{text}</>
  if (!segments) {
    return (
      <span className="furigana-fallback" data-furigana={normalized}>
        {text}
      </span>
    )
  }
  return (
    <>
      {segments.map((segment, index) =>
        segment.reading ? (
          <span
            key={`${index}-${segment.text}`}
            className="furigana"
            data-furigana={segment.reading}
          >
            {segment.text}
          </span>
        ) : (
          <Fragment key={`${index}-${segment.text}`}>{segment.text}</Fragment>
        ),
      )}
    </>
  )
}

/**
 * Рендерит текст токенами: у известных слов с кандзи появляется фуригана,
 * у остальных остаётся исходный фрагмент.
 */
export function renderTokenizedText(
  text: string,
  tokens: TextToken[] | undefined,
  offset: number,
  furigana: boolean,
  keyPrefix = 'furigana',
): ReactNode {
  if (!furigana || !text || !tokens?.length) return text
  const start = offset
  const end = offset + text.length
  const parts: ReactNode[] = []
  let cursor = 0

  for (const token of tokens) {
    if (token.end <= start) continue
    if (token.start >= end) break
    const localStart = Math.max(token.start, start) - start
    const localEnd = Math.min(token.end, end) - start
    if (localEnd <= cursor) continue
    const from = Math.max(localStart, cursor)
    if (from > cursor) parts.push(text.slice(cursor, from))
    const slice = text.slice(from, localEnd)
    const whole =
      localStart === token.start - start &&
      localEnd === token.end - start &&
      from === localStart
    if (whole && token.kind === 'word') {
      const reading = furiganaReadingForToken(token)
      if (reading) {
        parts.push(
          <FuriganaText
            key={`${keyPrefix}-${token.start}`}
            text={slice}
            reading={reading}
          />,
        )
        cursor = localEnd
        continue
      }
    }
    parts.push(slice)
    cursor = localEnd
  }

  if (cursor < text.length) parts.push(text.slice(cursor))
  return parts.length ? <>{parts}</> : text
}
