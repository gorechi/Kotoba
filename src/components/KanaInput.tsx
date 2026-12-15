import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CompositionEvent,
  type FocusEvent,
  type RefObject,
} from 'react'
import {
  convertForModeSwitch,
  extraSigns,
  kanaModes,
  toJapanesePunctuation,
  type KanaMode,
} from '../lib/romaji'
import { convertKanaInput, finalizeKanaInput } from '../lib/cyrillic-input'
import { useI18n } from '../lib/i18n-react'
import { Icon } from './Icon'

interface KanaInputProps {
  id: string
  value: string
  onChange: (value: string) => void
  mode: KanaMode
  onModeChange: (mode: KanaMode) => void
  placeholder?: string
  maxLength?: number
  autoFocus?: boolean
  inputRef?: RefObject<HTMLInputElement | null>
  tip?: string
  ariaLabel?: string
  onBlur?: () => void
  /** Компактный вид: знаки и переключатель прячутся в поповер. */
  compact?: boolean
  /** Тихий вид: только поле ввода, без переключателя и знаков. */
  plain?: boolean
}

export function KanaInput({
  id,
  value,
  onChange,
  mode,
  onModeChange,
  placeholder,
  maxLength,
  autoFocus,
  inputRef,
  tip,
  ariaLabel,
  onBlur,
  compact = false,
  plain = false,
}: KanaInputProps) {
  const { t } = useI18n()
  const localRef = useRef<HTMLInputElement>(null)
  const ref = inputRef ?? localRef
  const rootRef = useRef<HTMLDivElement>(null)
  const composingRef = useRef(false)
  const caretRef = useRef<number | null>(null)
  const caretToEndRef = useRef(false)
  const [signsOpen, setSignsOpen] = useState(false)

  useLayoutEffect(() => {
    const input = ref.current
    if (!input) return
    if (caretRef.current !== null) {
      const position = Math.min(caretRef.current, input.value.length)
      caretRef.current = null
      input.focus()
      input.setSelectionRange(position, position)
      return
    }
    if (caretToEndRef.current) {
      caretToEndRef.current = false
      input.setSelectionRange(input.value.length, input.value.length)
    }
  }, [value, ref])

  useEffect(() => {
    if (!signsOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return
      setSignsOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setSignsOpen(false)
      ref.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [signsOpen, ref])

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const next = input.value
    if (composingRef.current) {
      onChange(next)
      return
    }
    const atEnd =
      input.selectionStart === next.length && input.selectionEnd === next.length
    if (!atEnd) {
      onChange(toJapanesePunctuation(next, mode))
      return
    }
    const converted = convertKanaInput(next, mode)
    if (converted !== next) caretToEndRef.current = true
    onChange(converted)
  }

  const handleCompositionEnd = (event: CompositionEvent<HTMLInputElement>) => {
    composingRef.current = false
    const next = event.currentTarget.value
    const converted = convertKanaInput(next, mode)
    if (converted !== next) {
      caretToEndRef.current = true
      onChange(converted)
    }
  }

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    const final = finalizeKanaInput(event.currentTarget.value, mode)
    if (final !== event.currentTarget.value) onChange(final)
    onBlur?.()
  }

  const switchMode = (next: KanaMode) => {
    if (next === mode) return
    const prepared = finalizeKanaInput(value, next)
    const converted = convertForModeSwitch(prepared, mode, next)
    if (converted !== value) {
      caretToEndRef.current = true
      onChange(converted)
    }
    onModeChange(next)
    ref.current?.focus()
  }

  const insertSign = (sign: string) => {
    const input = ref.current
    const start = input?.selectionStart ?? value.length
    const end = input?.selectionEnd ?? start
    const next = value.slice(0, start) + sign + value.slice(end)
    if (maxLength !== undefined && next.length > maxLength) return
    caretRef.current = start + sign.length
    onChange(next)
    input?.focus()
  }

  const signs = extraSigns(mode)
  const modes = kanaModes()

  const modeButtons = (inPopover: boolean) =>
    modes.map((option) => (
      <button
        key={option.mode}
        type="button"
        className={`kana-mode${mode === option.mode ? ' active' : ''}`}
        aria-pressed={mode === option.mode}
        tabIndex={inPopover ? undefined : -1}
        title={option.title}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => switchMode(option.mode)}
      >
        {option.label}
      </button>
    ))

  const signButtons = (inPopover: boolean) =>
    signs.map((sign) => (
      <button
        key={sign}
        type="button"
        className="kana-sign"
        title={t('kanaInput.insert', { sign })}
        aria-label={t('kanaInput.insert', { sign })}
        tabIndex={inPopover ? undefined : -1}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => insertSign(sign)}
      >
        {sign}
      </button>
    ))

  return (
    <div
      ref={rootRef}
      className={`kana-input${compact ? ' kana-input--compact' : ''}${
        plain ? ' kana-input--plain' : ''
      }`}
      data-local-context-menu={compact ? '' : undefined}
    >
      <div className="kana-input-shell">
        <input
          ref={ref}
          id={id}
          className="jp-input"
          value={value}
          onChange={handleChange}
          onCompositionStart={() => {
            composingRef.current = true
          }}
          onCompositionEnd={handleCompositionEnd}
          onBlur={handleBlur}
          onContextMenu={
            compact
              ? (event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  setSignsOpen(true)
                }
              : undefined
          }
          placeholder={placeholder}
          maxLength={maxLength}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label={ariaLabel}
        />
        {!plain &&
          (compact ? (
            <button
              type="button"
              className="kana-signs-trigger"
              aria-label={t('kanaInput.extraAria')}
              title={t('kanaInput.extraAria')}
              aria-expanded={signsOpen}
              onClick={() => setSignsOpen((open) => !open)}
            >
              <Icon name="more" size={20} />
            </button>
          ) : (
            <div
              className="kana-modes"
              role="group"
              aria-label={t('kanaInput.modeAria')}
            >
              {modeButtons(false)}
            </div>
          ))}
      </div>

      {!plain &&
        (compact ? (
          signsOpen && (
            <div
              className="kana-popover"
              role="group"
              aria-label={t('kanaInput.extraAria')}
            >
              <div
                className="kana-popover-modes"
                role="group"
                aria-label={t('kanaInput.modeAria')}
              >
                {modeButtons(true)}
              </div>
              <div
                className="kana-signs"
                role="group"
                aria-label={t('kanaInput.extraAria')}
              >
                <span className="kana-signs-label">{t('kanaInput.signs')}</span>
                {signButtons(true)}
              </div>
            </div>
          )
        ) : (
          <>
            {tip && <p className="kana-tip">{tip}</p>}

            {signs.length > 0 && (
              <div
                className="kana-signs"
                role="group"
                aria-label={t('kanaInput.extraAria')}
              >
                <span className="kana-signs-label">{t('kanaInput.signs')}</span>
                {signButtons(false)}
              </div>
            )}
          </>
        ))}
    </div>
  )
}
