import type { KeyboardEvent, ReactNode } from 'react'
import type {
  AdjectiveClass,
  AdjectiveFormKey,
  CardTemplate,
  VerbClass,
  VerbFormKey,
} from '../../types'
import type { GeneratedFormsState } from '../useGeneratedForms'
import { useI18n } from '../../lib/i18n-react'
import { cardTemplateCapabilities } from '../../lib/card-templates'
import {
  ADJECTIVE_CLASSES,
  ADJECTIVE_CLASS_LABEL_KEYS,
  ADJECTIVE_FORMS,
  adjectiveFormDefs,
} from '../../lib/adjective-forms'
import {
  VERB_CLASSES,
  VERB_CLASS_LABEL_KEYS,
  VERB_FORMS,
} from '../../lib/verb-forms'
import { CardSidePanel } from '../CardSidePanel'
import { FormsPanel } from '../FormsPanel'

interface CardFormSidePanelProps {
  template: CardTemplate
  wordKanjiPanel: ReactNode
  formsMode: 'idle' | 'notice' | 'ready'
  front: string
  mismatchNotice: ReactNode
  baseSuggestion: ReactNode
  observedForms: string[]
  onRemoveObserved: (value: string) => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  verbForms: GeneratedFormsState<VerbClass, VerbFormKey>
  adjectiveForms: GeneratedFormsState<AdjectiveClass, AdjectiveFormKey>
  kanjiSections: ReactNode
}

/** Правая колонка формы: формы глагола/прилагательного, кандзи или связи слов. */
export function CardFormSidePanel({
  template,
  wordKanjiPanel,
  formsMode,
  front,
  mismatchNotice,
  baseSuggestion,
  observedForms,
  onRemoveObserved,
  onKeyDown,
  verbForms,
  adjectiveForms,
  kanjiSections,
}: CardFormSidePanelProps) {
  const { t } = useI18n()
  const capabilities = cardTemplateCapabilities(template)
  const notice = mismatchNotice ?? baseSuggestion

  if (capabilities.forms === 'verb') {
    return (
      <div className="side-stack">
        {wordKanjiPanel}
        <FormsPanel
          title={t('verbForm.title')}
          hint={formsMode === 'ready' ? t('verbForm.hint') : ''}
          resetLabel={t('verbForm.reset')}
          canReset={formsMode === 'ready' && Boolean(front.trim())}
          onReset={verbForms.reset}
          classFieldId="verb-class"
          classLabel={t('verbForm.class')}
          classHint={t('verbForm.classHint')}
          classValue={verbForms.cls}
          classOptions={VERB_CLASSES.map((item) => ({
            value: item,
            label: t(VERB_CLASS_LABEL_KEYS[item]),
          }))}
          onClassChange={(value) => verbForms.changeClass(value as VerbClass)}
          emptyLabel={front.trim() ? '' : t('verbForm.empty')}
          fieldIdPrefix="verb-form"
          fields={
            formsMode === 'ready' && front.trim()
              ? VERB_FORMS.filter(
                  (form) =>
                    verbForms.values.dictionary.trim() !== front.trim() ||
                    form.key !== 'dictionary',
                ).map((form) => ({
                  key: form.key,
                  label: t(form.labelKey),
                  value: verbForms.values[form.key],
                }))
              : []
          }
          onFieldChange={(key, value) =>
            verbForms.changeValue(key as VerbFormKey, value)
          }
          mode={formsMode}
          notice={notice}
          observedForms={observedForms}
          observedTitle={t('cardForm.observedForms')}
          onRemoveObserved={onRemoveObserved}
          removeObservedTitle={(value) =>
            t('cardForm.observedFormRemove', { form: value })
          }
          onKeyDown={onKeyDown}
        />
      </div>
    )
  }

  if (capabilities.forms === 'adjective') {
    return (
      <div className="side-stack">
        {wordKanjiPanel}
        <FormsPanel
          title={t('adjectiveForm.title')}
          hint={formsMode === 'ready' ? t('adjectiveForm.hint') : ''}
          resetLabel={t('adjectiveForm.reset')}
          canReset={formsMode === 'ready' && Boolean(front.trim())}
          onReset={adjectiveForms.reset}
          classFieldId="adjective-class"
          classLabel={t('adjectiveForm.class')}
          classHint={t('adjectiveForm.classHint')}
          classValue={adjectiveForms.cls}
          classOptions={ADJECTIVE_CLASSES.map((item) => ({
            value: item,
            label: t(ADJECTIVE_CLASS_LABEL_KEYS[item]),
          }))}
          onClassChange={(value) =>
            adjectiveForms.changeClass(value as AdjectiveClass)
          }
          emptyLabel={front.trim() ? '' : t('adjectiveForm.empty')}
          fieldIdPrefix="adjective-form"
          fields={
            formsMode === 'ready' && front.trim()
              ? [
                  ...(adjectiveForms.values.dictionary.trim() !== front.trim()
                    ? ADJECTIVE_FORMS.filter(
                        (form) => form.key === 'dictionary',
                      )
                    : []),
                  ...adjectiveFormDefs(adjectiveForms.cls),
                ].map((form) => ({
                  key: form.key,
                  label: t(form.labelKey),
                  value: adjectiveForms.values[form.key],
                }))
              : []
          }
          onFieldChange={(key, value) =>
            adjectiveForms.changeValue(key as AdjectiveFormKey, value)
          }
          mode={formsMode}
          notice={notice}
          observedForms={observedForms}
          observedTitle={t('cardForm.observedForms')}
          onRemoveObserved={onRemoveObserved}
          removeObservedTitle={(value) =>
            t('cardForm.observedFormRemove', { form: value })
          }
          onKeyDown={onKeyDown}
        />
      </div>
    )
  }

  if (capabilities.readings) {
    return (
      <CardSidePanel title={t('kanjiForm.sideTitle')} notice={mismatchNotice}>
        {kanjiSections}
      </CardSidePanel>
    )
  }

  if (wordKanjiPanel) {
    return mismatchNotice ? (
      <div className="side-stack">
        {mismatchNotice}
        {wordKanjiPanel}
      </div>
    ) : (
      <>{wordKanjiPanel}</>
    )
  }

  return null
}
