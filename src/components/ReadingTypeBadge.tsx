import type { CardReading } from '../types'
import { useI18n } from '../lib/i18n-react'
import {
  READING_TYPE_LABEL_KEY,
  effectiveReadingType,
} from '../lib/kanji-readings'

interface ReadingTypeBadgeProps {
  kanji: string
  reading: CardReading
}

/** Метка «он / кун / имя» для чтения кандзи. */
export function ReadingTypeBadge({ kanji, reading }: ReadingTypeBadgeProps) {
  const { t } = useI18n()
  const type = effectiveReadingType(kanji, reading)
  if (!type) return null
  return (
    <span className={`reading-type-badge ${type}`}>
      {t(READING_TYPE_LABEL_KEY[type])}
    </span>
  )
}
