import type {
  SrsEasyBonus,
  SrsGrowth,
  SrsHardGrowth,
  SrsPreset,
  SrsSettings as SrsSettingsValue,
} from '../types'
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

const GROWTH_OPTIONS: { value: SrsGrowth; labelKey: string }[] = [
  { value: 'slow', labelKey: 'settings.srsGrowthSlow' },
  { value: 'normal', labelKey: 'settings.srsGrowthNormal' },
  { value: 'fast', labelKey: 'settings.srsGrowthFast' },
]

const HARD_GROWTH_OPTIONS: { value: SrsHardGrowth; labelKey: string }[] = [
  { value: 'low', labelKey: 'settings.srsHardLow' },
  { value: 'normal', labelKey: 'settings.srsHardNormal' },
  { value: 'high', labelKey: 'settings.srsHardHigh' },
]

const EASY_BONUS_OPTIONS: { value: SrsEasyBonus; labelKey: string }[] = [
  { value: 'low', labelKey: 'settings.srsEasyLow' },
  { value: 'normal', labelKey: 'settings.srsEasyNormal' },
  { value: 'high', labelKey: 'settings.srsEasyHigh' },
]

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
              value={value.growth}
              onChange={(event) =>
                update({ growth: event.target.value as SrsGrowth })
              }
            >
              {GROWTH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </Select>
          </div>

          <div className="field">
            <label htmlFor="srs-hard-growth">{t('settings.srsHardFactor')}</label>
            <Select
              id="srs-hard-growth"
              value={value.hardGrowth}
              onChange={(event) =>
                update({ hardGrowth: event.target.value as SrsHardGrowth })
              }
            >
              {HARD_GROWTH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </Select>
          </div>

          <div className="field">
            <label htmlFor="srs-easy-bonus">{t('settings.srsEasyBonus')}</label>
            <Select
              id="srs-easy-bonus"
              value={value.easyBonus}
              onChange={(event) =>
                update({ easyBonus: event.target.value as SrsEasyBonus })
              }
            >
              {EASY_BONUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <p className="hint">{t('settings.srsReviewsHint')}</p>
      </section>

      <p className="hint">{t('settings.srsHint')}</p>
    </div>
  )
}
