// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { CardFormsView } from './CardFormsView'
import { makeCard } from '../test/factories'

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

afterEach(cleanup)

describe('CardFormsView', () => {
  it('показывает формы глагола и ручные правки', () => {
    const card = makeCard({
      front: '行く',
      template: 'verb',
      verbClass: 'godan',
      verbForms: { te: '行って（вручную）' },
    })

    render(<CardFormsView card={card} />)

    expect(screen.getByText('verbForm.title')).toBeTruthy()
    expect(screen.getByText('行って（вручную）')).toBeTruthy()
    expect(screen.getByText('行きます')).toBeTruthy()
  })

  it('показывает формы прилагательного и тип', () => {
    const card = makeCard({
      front: '静か',
      template: 'adjective',
      adjectiveClass: 'na',
    })

    render(<CardFormsView card={card} />)

    expect(screen.getByText('adjectiveForm.title')).toBeTruthy()
    expect(screen.getByText('adjectiveForm.classNa')).toBeTruthy()
    expect(screen.getByText('静かな')).toBeTruthy()
    expect(screen.getByText('静かじゃない')).toBeTruthy()
  })

  it('не дублирует словарную форму у и-прилагательного', () => {
    const card = makeCard({
      front: '高い',
      template: 'adjective',
      adjectiveClass: 'i',
    })

    render(<CardFormsView card={card} />)

    expect(screen.queryByText('高い')).toBeNull()
    expect(screen.getByText('高くない')).toBeTruthy()
  })

  it('показывает встреченные формы в полном просмотре', () => {
    const card = makeCard({
      front: '食べる',
      template: 'verb',
      verbClass: 'ichidan',
      observedForms: ['食べさせられた'],
    })

    render(<CardFormsView card={card} />)

    expect(screen.getByText('cardForm.observedForms')).toBeTruthy()
    expect(screen.getByText('食べさせられた')).toBeTruthy()
  })

  it('показывает словарную форму, если она отличается от слова', () => {
    const card = makeCard({
      front: 'いただきます',
      template: 'verb',
      verbClass: 'godan',
      verbForms: { dictionary: 'いただく' },
    })

    render(<CardFormsView card={card} />)

    expect(screen.getByText('verbForm.dictionary')).toBeTruthy()
    expect(screen.getByText('いただく')).toBeTruthy()
  })

  it('не показывает блок для обычной карточки', () => {
    const card = makeCard({ front: 'ねこ', template: 'word' })
    const { container } = render(<CardFormsView card={card} />)
    expect(container.querySelector('.card-forms')).toBeNull()
  })

  it('в компактном режиме оставляет только основные формы', () => {
    const verbCard = makeCard({
      front: '行く',
      template: 'verb',
      verbClass: 'godan',
    })
    const { container, rerender } = render(
      <CardFormsView card={verbCard} compact />,
    )
    expect(container.querySelectorAll('.card-forms-item')).toHaveLength(8)
    expect(screen.queryByText('verbForm.dictionary')).toBeNull()

    const adjectiveCard = makeCard({
      front: '高い',
      template: 'adjective',
      adjectiveClass: 'i',
    })
    rerender(<CardFormsView card={adjectiveCard} compact />)
    expect(container.querySelectorAll('.card-forms-item')).toHaveLength(8)

    const naCard = makeCard({
      front: '静か',
      template: 'adjective',
      adjectiveClass: 'na',
    })
    rerender(<CardFormsView card={naCard} compact />)
    expect(container.querySelectorAll('.card-forms-item')).toHaveLength(8)
    expect(screen.getByText('静かな')).toBeTruthy()
  })
})
