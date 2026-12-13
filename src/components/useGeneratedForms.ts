import { useEffect, useRef, useState } from 'react'

interface GeneratedFormsOptions<C extends string, K extends string> {
  /** Показывать и пересчитывать формы только для нужного шаблона. */
  active: boolean
  front: string
  reading: string
  /** Слово сохранённой карточки: её правки переносятся только при том же слове. */
  cardFront: string
  storedClass?: C
  storedOverrides?: Partial<Record<K, string>>
  initialClass: C
  initialValues: Record<K, string>
  detect: (front: string, reading: string) => C
  generate: (front: string, cls: C, reading: string) => Record<K, string>
}

export interface GeneratedFormsState<C extends string, K extends string> {
  cls: C
  values: Record<K, string>
  manual: boolean
  setManual: (value: boolean) => void
  changeClass: (next: C) => void
  changeValue: (key: K, value: string) => void
  reset: () => void
}

/**
 * Состояние редактирования генерируемых форм (глагол или прилагательное).
 * Формы пересчитываются при смене слова, чтения или класса, а ручные
 * правки сохраняются только для неизменившегося слова.
 */
export function useGeneratedForms<C extends string, K extends string>({
  active,
  front,
  reading,
  cardFront,
  storedClass,
  storedOverrides,
  initialClass,
  initialValues,
  detect,
  generate,
}: GeneratedFormsOptions<C, K>): GeneratedFormsState<C, K> {
  const [cls, setCls] = useState<C>(initialClass)
  const [values, setValues] = useState<Record<K, string>>(initialValues)
  const [manual, setManual] = useState(false)
  const sourceRef = useRef<string | null>(null)

  useEffect(() => {
    if (!active) {
      sourceRef.current = null
      setManual(false)
      return
    }
    if (manual) return
    const source = `${front.trim()}\u0000${reading.trim()}`
    const sameFront = front.trim() === cardFront.trim()
    // Класс сохранённой карточки главнее: его мог выбрать пользователь.
    const storedForCard = sameFront && storedClass ? storedClass : undefined

    if (sourceRef.current !== source) {
      const first = sourceRef.current === null
      sourceRef.current = source
      const nextClass =
        (first ? storedForCard : undefined) ?? detect(front, reading)
      setCls(nextClass)
      setValues({
        ...generate(front, nextClass, reading),
        ...(first && sameFront ? (storedOverrides ?? {}) : {}),
      })
      return
    }

    if (storedForCard) return
    // Слово не изменилось, но словарь мог уточнить класс после
    // асинхронной проверки. Тогда пересобираем формы с верным классом.
    const nextClass = detect(front, reading)
    if (nextClass === cls) return
    setCls(nextClass)
    setValues(generate(front, nextClass, reading))
  }, [
    active,
    front,
    reading,
    manual,
    cardFront,
    storedClass,
    storedOverrides,
    detect,
    generate,
    cls,
  ])

  const changeClass = (next: C) => {
    setManual(true)
    setCls(next)
    setValues(generate(front, next, reading))
  }

  const changeValue = (key: K, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  const reset = () => {
    setValues(generate(front, cls, reading))
  }

  return { cls, values, manual, setManual, changeClass, changeValue, reset }
}
