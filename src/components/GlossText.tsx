import { Fragment, type ReactNode } from 'react'
import type { TextGloss } from '../types'
import type { TextToken } from '../lib/analysis/text-tokens'
import type { KnownCharacterIndex } from '../lib/known-characters'
import { findGlossMatches } from '../lib/glosses'
import { renderTokenizedText } from './FuriganaText'

interface GlossTextProps {
  text: string
  glosses?: TextGloss[]
  tokens?: TextToken[]
  /** Смещение текста в координатах токенов. */
  offset?: number
  furigana?: boolean
  /** Если задан, чтение показывается только над неизученными кандзи. */
  knownCharacters?: KnownCharacterIndex
}

/** Показывает текст с подсветкой размеченных фрагментов и фуриганой. */
export function GlossText({
  text,
  glosses,
  tokens,
  offset = 0,
  furigana = false,
  knownCharacters,
}: GlossTextProps) {
  const matches = findGlossMatches(text, glosses ?? [], tokens, offset)
  if (matches.length === 0) {
    return (
      <>
        {renderTokenizedText(text, tokens, offset, furigana, 'plain', knownCharacters)}
      </>
    )
  }

  const parts: ReactNode[] = []
  let cursor = 0

  for (const match of matches) {
    if (match.start > cursor) {
      parts.push(
        <Fragment key={`gap-${cursor}`}>
          {renderTokenizedText(
            text.slice(cursor, match.start),
            tokens,
            offset + cursor,
            furigana,
            `gap-${cursor}`,
            knownCharacters,
          )}
        </Fragment>,
      )
    }
    parts.push(
      <span
        key={`${match.start}-${match.term}`}
        className="text-gloss"
        data-gloss-term={match.term}
        title={match.gloss}
      >
        {renderTokenizedText(
          text.slice(match.start, match.end),
          tokens,
          offset + match.start,
          furigana,
          `gloss-${match.start}`,
          knownCharacters,
        )}
      </span>,
    )
    cursor = match.end
  }

  if (cursor < text.length) {
    parts.push(
      <Fragment key={`tail-${cursor}`}>
        {renderTokenizedText(
          text.slice(cursor),
          tokens,
          offset + cursor,
          furigana,
          `tail-${cursor}`,
          knownCharacters,
        )}
      </Fragment>,
    )
  }
  return <>{parts}</>
}
