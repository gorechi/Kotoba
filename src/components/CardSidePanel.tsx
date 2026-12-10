import type { ReactNode } from 'react'

interface CardSidePanelProps {
  title: string
  notice?: ReactNode
  children?: ReactNode
}

/** Боковая колонка карточки, не привязанная к формам слова. */
export function CardSidePanel({
  title,
  notice,
  children,
}: CardSidePanelProps) {
  return (
    <div className="forms-panel">
      <div className="forms-panel-head">
        <div>
          <h3>{title}</h3>
        </div>
      </div>
      {notice}
      {children}
    </div>
  )
}
