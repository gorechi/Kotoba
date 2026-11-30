import type { ReactNode } from 'react'
import type { TextGloss } from '../types'
import { findGlossMatches } from '../lib/glosses'

interface GlossTextProps {
  text: string
  glosses?: TextGloss[]
}

/** Показывает текст с подсветкой размеченных фрагментов. */
export function GlossText({ text, glosses }: GlossTextProps) {
  const matches = findGlossMatches(text, glosses ?? [])
  if (matches.length === 0) return <>{text}</>

  const parts: ReactNode[] = []
  let cursor = 0

  for (const match of matches) {
    if (match.start > cursor) {
      parts.push(text.slice(cursor, match.start))
    }
    parts.push(
      <span
        key={`${match.start}-${match.term}`}
        className="text-gloss"
        data-gloss-term={match.term}
        title={match.gloss}
      >
        {text.slice(match.start, match.end)}
      </span>,
    )
    cursor = match.end
  }

  if (cursor < text.length) parts.push(text.slice(cursor))
  return <>{parts}</>
}
