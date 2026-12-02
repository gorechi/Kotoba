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
}: GeneratedFormsOptions<C, K>) {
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
    if (sourceRef.current === source) return
    const first = sourceRef.current === null
    sourceRef.current = source
    if (first) {
      const sameFront = front.trim() === cardFront.trim()
      const nextClass =
        sameFront && storedClass ? storedClass : detect(front, reading)
      setCls(nextClass)
      setValues({
        ...generate(front, nextClass, reading),
        ...(sameFront ? (storedOverrides ?? {}) : {}),
      })
      return
    }
    const nextClass = detect(front, reading)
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

  return { cls, values, setManual, changeClass, changeValue, reset }
}
