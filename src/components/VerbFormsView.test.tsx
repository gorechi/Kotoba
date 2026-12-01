// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { VerbFormsView } from './VerbFormsView'
import { makeCard } from '../test/factories'

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

afterEach(cleanup)

describe('VerbFormsView', () => {
  it('показывает формы глагола и ручные правки', () => {
    const card = makeCard({
      front: '行く',
      template: 'verb',
      verbClass: 'godan',
      verbForms: { te: '行って（вручную）' },
    })

    render(<VerbFormsView card={card} />)

    expect(screen.getByText('verbForm.title')).toBeTruthy()
    expect(screen.getByText('行って（вручную）')).toBeTruthy()
    expect(screen.getByText('行きます')).toBeTruthy()
  })

  it('не показывает блок для обычной карточки', () => {
    const card = makeCard({ front: 'ねこ', template: 'word' })
    const { container } = render(<VerbFormsView card={card} />)
    expect(container.querySelector('.verb-forms')).toBeNull()
  })

  it('в компактном режиме показывает только основные формы', () => {
    const card = makeCard({
      front: '行く',
      template: 'verb',
      verbClass: 'godan',
    })
    const { container } = render(<VerbFormsView card={card} compact />)
    expect(container.querySelectorAll('.verb-form-item')).toHaveLength(8)
    expect(screen.queryByText('verbForm.dictionary')).toBeNull()
  })
})
