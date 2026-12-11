// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useGeneratedForms } from './useGeneratedForms'

type Cls = 'i' | 'na'
type Key = 'dictionary' | 'te'

const generate = (front: string, cls: Cls): Record<Key, string> => ({
  dictionary: front,
  te: `${cls}:${front}`,
})

interface Props {
  front: string
  cardFront: string
  storedClass?: Cls
  initialClass: Cls
  initialValues: Record<Key, string>
  detect: () => Cls
}

function useForms(props: Props) {
  return useGeneratedForms<Cls, Key>({
    active: true,
    front: props.front,
    reading: '',
    cardFront: props.cardFront,
    storedClass: props.storedClass,
    initialClass: props.initialClass,
    initialValues: props.initialValues,
    detect: props.detect,
    generate,
  })
}

describe('useGeneratedForms', () => {
  it('уточняет класс, когда словарь отвечает после первого ввода', () => {
    let dictionaryClass: Cls | undefined
    const detect = () => dictionaryClass ?? 'i'
    const { result, rerender } = renderHook(useForms, {
      initialProps: {
        front: 'きれい',
        cardFront: '',
        initialClass: 'i' as Cls,
        initialValues: generate('きれい', 'i'),
        detect,
      },
    })

    expect(result.current.cls).toBe('i')

    dictionaryClass = 'na'
    rerender({
      front: 'きれい',
      cardFront: '',
      initialClass: 'i' as Cls,
      initialValues: generate('きれい', 'i'),
      detect: () => dictionaryClass ?? 'i',
    })

    expect(result.current.cls).toBe('na')
    expect(result.current.values.te).toBe('na:きれい')
  })

  it('не перебивает класс, сохранённый в карточке', () => {
    const props: Props = {
      front: 'きれい',
      cardFront: 'きれい',
      storedClass: 'i',
      initialClass: 'i',
      initialValues: generate('きれい', 'i'),
      detect: () => 'na',
    }
    const { result, rerender } = renderHook(useForms, { initialProps: props })

    rerender({ ...props, detect: () => 'na' })

    expect(result.current.cls).toBe('i')
    expect(result.current.values.te).toBe('i:きれい')
  })

  it('не меняет класс, выбранный вручную', () => {
    let detected: Cls = 'i'
    const props: Props = {
      front: 'きれい',
      cardFront: '',
      initialClass: 'i',
      initialValues: generate('きれい', 'i'),
      detect: () => detected,
    }
    const { result, rerender } = renderHook(useForms, { initialProps: props })

    act(() => result.current.changeClass('na'))
    expect(result.current.cls).toBe('na')

    detected = 'i'
    rerender({ ...props, detect: () => detected })

    expect(result.current.cls).toBe('na')
    expect(result.current.values.te).toBe('na:きれい')
  })
})
