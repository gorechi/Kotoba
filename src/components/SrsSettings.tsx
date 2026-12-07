import type { SrsPreset, SrsSettings as SrsSettingsValue } from '../types'
import { useI18n } from '../lib/i18n-react'
import { SRS_PRESETS } from '../lib/srs'
import { NumberInput } from './NumberInput'
import { Select } from './Select'

const PRESETS: { value: SrsPreset; labelKey: string }[] = [
  { value: 'soft', labelKey: 'settings.srsPresetSoft' },
  { value: 'standard', labelKey: 'settings.srsPresetStandard' },
  { value: 'intensive', labelKey: 'settings.srsPresetIntensive' },
  { value: 'custom', labelKey: 'settings.srsPresetCustom' },
]

const GROWTH_OPTIONS = [0.8, 0.9, 1, 1.1, 1.2]
const HARD_FACTOR_OPTIONS = [1, 1.1, 1.15, 1.2, 1.25, 1.3, 1.4, 1.5]
const EASY_BONUS_OPTIONS = [1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2]

/** Импортированное значение не должно пропадать, даже если его нет в списке. */
function withCurrent(options: number[], current: number): number[] {
  return options.includes(current)
    ? options
    : [...options, current].sort((a, b) => a - b)
}

function factorLabel(factor: number): string {
  return `${factor}×`
}

interface SrsSettingsProps {
  value: SrsSettingsValue
  onChange: (value: SrsSettingsValue) => void
}

export function SrsSettings({ value, onChange }: SrsSettingsProps) {
  const { t } = useI18n()

  const update = (patch: Partial<SrsSettingsValue>) => {
    onChange({ ...value, ...patch, preset: 'custom' })
  }

  const choosePreset = (preset: SrsPreset) => {
    if (preset === 'custom') {
      onChange({ ...value, preset: 'custom' })
      return
    }
    onChange({ ...SRS_PRESETS[preset] })
  }

  return (
    <div className="srs-settings">
      <div className="segmented srs-presets" role="group" aria-label={t('settings.srsPresetAria')}>
        {PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            className={value.preset === preset.value ? 'active' : ''}
            onClick={() => choosePreset(preset.value)}
          >
            {t(preset.labelKey)}
          </button>
        ))}
      </div>
      <p className="hint">{t('settings.srsPresetsHint')}</p>

      <section className="srs-section">
        <h3>{t('settings.srsLearning')}</h3>
        <div className="srs-grid">
          <div className="field">
            <label htmlFor="srs-again">{t('settings.srsAgain')}</label>
            <NumberInput
              id="srs-again"
              min={1}
              max={120}
              value={value.againMinutes}
              onChange={(againMinutes) => update({ againMinutes })}
            />
          </div>

          <div className="field">
            <label htmlFor="srs-hard">{t('settings.srsHard')}</label>
            <NumberInput
              id="srs-hard"
              min={1}
              max={72}
              value={value.hardHours}
              onChange={(hardHours) => update({ hardHours })}
            />
          </div>

          <div className="field">
            <label htmlFor="srs-good">{t('settings.srsGood')}</label>
            <NumberInput
              id="srs-good"
              min={1}
              max={168}
              value={value.goodHours}
              onChange={(goodHours) => update({ goodHours })}
            />
          </div>

          <div className="field">
            <label htmlFor="srs-easy">{t('settings.srsEasy')}</label>
            <NumberInput
              id="srs-easy"
              min={1}
              max={30}
              value={value.easyDays}
              onChange={(easyDays) => update({ easyDays })}
            />
          </div>
        </div>
      </section>

      <section className="srs-section">
        <h3>{t('settings.srsReviews')}</h3>
        <div className="srs-grid">
          <div className="field">
            <label htmlFor="srs-max-interval">{t('settings.srsMaxInterval')}</label>
            <NumberInput
              id="srs-max-interval"
              min={30}
              max={3650}
              value={value.maxIntervalDays}
              onChange={(maxIntervalDays) => update({ maxIntervalDays })}
            />
          </div>

          <div className="field">
            <label htmlFor="srs-growth">{t('settings.srsGrowth')}</label>
            <Select
              id="srs-growth"
              value={String(value.growthFactor)}
              onChange={(event) =>
                update({ growthFactor: Number(event.target.value) })
              }
            >
              {withCurrent(GROWTH_OPTIONS, value.growthFactor).map((factor) => (
                <option key={factor} value={factor}>
                  {factorLabel(factor)}
                </option>
              ))}
            </Select>
          </div>

          <div className="field">
            <label htmlFor="srs-hard-factor">{t('settings.srsHardFactor')}</label>
            <Select
              id="srs-hard-factor"
              value={String(value.hardFactor)}
              onChange={(event) =>
                update({ hardFactor: Number(event.target.value) })
              }
            >
              {withCurrent(HARD_FACTOR_OPTIONS, value.hardFactor).map((factor) => (
                <option key={factor} value={factor}>
                  {factorLabel(factor)}
                </option>
              ))}
            </Select>
          </div>

          <div className="field">
            <label htmlFor="srs-easy-bonus">{t('settings.srsEasyBonus')}</label>
            <Select
              id="srs-easy-bonus"
              value={String(value.easyBonus)}
              onChange={(event) =>
                update({ easyBonus: Number(event.target.value) })
              }
            >
              {withCurrent(EASY_BONUS_OPTIONS, value.easyBonus).map((factor) => (
                <option key={factor} value={factor}>
                  {factorLabel(factor)}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </section>

      <p className="hint">{t('settings.srsHint')}</p>
    </div>
  )
}
