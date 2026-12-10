import type { CardTemplate } from '../types'
import { useI18n } from '../lib/i18n-react'
import { CARD_TEMPLATES } from '../lib/card-templates'

interface DeckTabsProps {
  value: CardTemplate
  onChange: (tab: CardTemplate) => void
}

/** Вкладки раздела «Колоды»: по одной на каждый шаблон карточки. */
export function DeckTabs({ value, onChange }: DeckTabsProps) {
  const { t } = useI18n()

  return (
    <div className="deck-tabs" role="tablist" aria-label={t('decks.tabsAria')}>
      {CARD_TEMPLATES.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          id={`deck-tab-${tab}`}
          aria-selected={tab === value}
          aria-controls="deck-tab-panel"
          className={`deck-tab${tab === value ? ' active' : ''}`}
          onClick={() => onChange(tab)}
        >
          {t(`decks.tab.${tab}`)}
        </button>
      ))}
    </div>
  )
}
