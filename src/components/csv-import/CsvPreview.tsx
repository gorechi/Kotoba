import type { Card, CardTemplate } from '../../types'
import { useI18n } from '../../lib/i18n-react'
import { validationMessageKey } from '../../lib/csv-validation'
import type { DuplicateReason } from '../../lib/duplicates'
import {
  PREVIEW_FILTERS,
  type AutoFilledField,
  type DuplicateAction,
  type FieldChange,
  type ImportSummary,
  type PreviewDuplicate,
  type PreviewFilter,
  type PreviewRow,
} from '../../lib/csv-import-utils'
import { Select } from '../Select'

interface CsvPreviewProps {
  template: CardTemplate
  previewRows: PreviewRow[]
  filteredTotal: number
  previewFilter: PreviewFilter
  onPreviewFilterChange: (filter: PreviewFilter) => void
  previewQuery: string
  onPreviewQueryChange: (query: string) => void
  previewCurrentPage: number
  previewTotalPages: number
  onPreviewPageChange: (page: number) => void
  duplicateMode: DuplicateAction
  onDuplicateModeChange: (mode: DuplicateAction) => void
  duplicatesLoading: boolean
  duplicateCount: number
  importSummary: ImportSummary
  actionFor: (info: PreviewRow) => DuplicateAction
  onRowActionChange: (index: number, action: DuplicateAction) => void
  previewExtra: (card: Card) => string[]
  previewChanges: (info: PreviewRow) => FieldChange[]
  previewReading: (card: Card) => string
  autoFieldLabelKey: (field: AutoFilledField) => string
  duplicateLabel: (duplicate: PreviewDuplicate) => string
  duplicateReasonLabel: (reason: DuplicateReason) => string
}

/** Предпросмотр импорта CSV: сводка, фильтры, строки и постраничная навигация. */
export function CsvPreview({
  template,
  previewRows,
  filteredTotal,
  previewFilter,
  onPreviewFilterChange,
  previewQuery,
  onPreviewQueryChange,
  previewCurrentPage,
  previewTotalPages,
  onPreviewPageChange,
  duplicateMode,
  onDuplicateModeChange,
  duplicatesLoading,
  duplicateCount,
  importSummary,
  actionFor,
  onRowActionChange,
  previewExtra,
  previewChanges,
  previewReading,
  autoFieldLabelKey,
  duplicateLabel,
  duplicateReasonLabel,
}: CsvPreviewProps) {
  const { t } = useI18n()

  return (
    <section className="import-preview">
      <div className="import-preview-head">
        <div>
          <strong>{t('data.previewTitle')}</strong>
          <span>
            {t('data.previewCount', {
              shown: previewRows.length,
              total: filteredTotal,
            })}
          </span>
        </div>
        {duplicatesLoading ? (
          <span className="import-preview-clean">
            {t('data.duplicatesChecking')}
          </span>
        ) : duplicateCount > 0 ? (
          <div className="import-preview-default">
            <span>{t('data.duplicateAction')}</span>
            <Select
              value={duplicateMode}
              aria-label={t('data.duplicateAction')}
              onChange={(event) =>
                onDuplicateModeChange(event.target.value as DuplicateAction)
              }
            >
              <option value="skip">{t('data.duplicateSkip')}</option>
              <option value="update">{t('data.duplicateUpdate')}</option>
              <option value="add">{t('data.duplicateAdd')}</option>
            </Select>
          </div>
        ) : (
          <span className="import-preview-clean">{t('data.noDuplicates')}</span>
        )}
      </div>

      {!duplicatesLoading && (
        <div className="import-preview-summary">
          <div className="import-preview-summary-row">
            <span>
              {t('data.previewSummaryNew', {
                n: importSummary.newCount,
              })}
            </span>
            <span>
              {t('data.previewSummaryDuplicates', {
                n: importSummary.duplicateCount,
              })}
            </span>
            <span>
              {t('data.previewSummaryErrors', {
                n: importSummary.errorCount,
              })}
            </span>
            {importSummary.warningCount > 0 && (
              <span>
                {t('data.previewSummaryWarnings', {
                  n: importSummary.warningCount,
                })}
              </span>
            )}
          </div>
          <div className="import-preview-summary-row import-preview-summary-row--plan">
            <strong>
              {t('data.previewWillAdd', { n: importSummary.willAdd })}
            </strong>
            <strong>
              {t('data.previewWillUpdate', {
                n: importSummary.willUpdate,
              })}
            </strong>
            <strong>
              {t('data.previewWillSkip', { n: importSummary.willSkip })}
            </strong>
          </div>
          {importSummary.errorTypes.length > 0 && (
            <div className="import-preview-error-types">
              {importSummary.errorTypes.map(({ code, count }) => (
                <span className="import-preview-error-type" key={code}>
                  {t(validationMessageKey(code))}: {count}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="import-preview-toolbar">
        <div
          className="segmented import-preview-filters"
          role="group"
          aria-label={t('data.previewFilterLabel')}
        >
          {PREVIEW_FILTERS.map((filter) => (
            <button
              type="button"
              key={filter.value}
              className={previewFilter === filter.value ? 'active' : ''}
              aria-pressed={previewFilter === filter.value}
              onClick={() => onPreviewFilterChange(filter.value)}
            >
              {t(filter.labelKey)}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="import-preview-search"
          value={previewQuery}
          onChange={(event) => onPreviewQueryChange(event.target.value)}
          placeholder={t('data.previewSearchPlaceholder')}
          aria-label={t('data.previewSearch')}
        />
      </div>

      <div className="import-preview-table">
        <div className="import-preview-row import-preview-row--head">
          <span>{t('data.previewRow')}</span>
          <span>{t('data.previewCard')}</span>
          <span>{t('data.previewStatus')}</span>
        </div>
        {previewRows.length === 0 ? (
          <p className="hint import-preview-empty">
            {t('data.previewNoMatches')}
          </p>
        ) : (
          previewRows.map((info) => {
            const action = actionFor(info)
            const extra = info.card ? previewExtra(info.card) : []
            const changes = previewChanges(info)
            return (
              <div className="import-preview-row" key={info.index}>
                <span className="import-preview-index">{info.index + 1}</span>
                <div className="import-preview-card">
                  {info.card ? (
                    <>
                      <strong>{info.card.front}</strong>
                      {template === 'kanji' ? (
                        <>
                          {previewReading(info.card) && (
                            <span className="import-preview-readings">
                              {previewReading(info.card)}
                            </span>
                          )}
                          {info.card.meaning && (
                            <span>
                              {t('data.fieldMeaning')}: {info.card.meaning}
                            </span>
                          )}
                        </>
                      ) : (
                        <span>
                          {[previewReading(info.card), info.card.meaning]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                      {extra.length > 0 && (
                        <span className="import-preview-extra">
                          {extra.join(' · ')}
                        </span>
                      )}
                      {info.autoFields.length > 0 && (
                        <span className="import-preview-auto">
                          {t('data.autofillPreview', {
                            fields: info.autoFields
                              .map((field) => t(autoFieldLabelKey(field)))
                              .join(', '),
                          })}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="import-preview-invalid">
                      {t('data.previewInvalid')}
                    </span>
                  )}
                  {info.errors.length > 0 && (
                    <div className="import-preview-issues">
                      {info.errors.map((issue, issueIndex) => (
                        <span
                          className="import-preview-issue is-error"
                          key={`${issue.code}-${issueIndex}`}
                        >
                          {t(validationMessageKey(issue.code))}
                        </span>
                      ))}
                    </div>
                  )}
                  {info.warnings.length > 0 && (
                    <div className="import-preview-issues import-preview-issues--warning">
                      {info.warnings.map((issue, issueIndex) => (
                        <span
                          className="import-preview-issue is-warning"
                          key={`${issue.code}-${issueIndex}`}
                        >
                          {t(validationMessageKey(issue.code))}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {info.duplicate ? (
                  <div className="import-preview-duplicate-wrap">
                    <div className="import-preview-duplicate">
                      <span className="import-preview-duplicate-meta">
                        <span>{duplicateLabel(info.duplicate)}</span>
                        <span className="import-preview-reason">
                          {duplicateReasonLabel(info.duplicate.reason)}
                        </span>
                      </span>
                      <Select
                        value={action}
                        aria-label={t('data.duplicateAction')}
                        onChange={(event) =>
                          onRowActionChange(
                            info.index,
                            event.target.value as DuplicateAction,
                          )
                        }
                      >
                        <option value="skip">{t('data.duplicateSkip')}</option>
                        <option value="update">{t('data.duplicateUpdate')}</option>
                        <option value="add">{t('data.duplicateAdd')}</option>
                      </Select>
                    </div>
                    {changes.length > 0 && (
                      <div className="import-preview-changes">
                        {changes.map((change) => (
                          <span
                            className="import-preview-change"
                            key={change.key}
                          >
                            <strong>{t(change.labelKey)}</strong>:{' '}
                            {change.before || '—'} → {change.after || '—'}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="import-preview-clean">
                    {info.card ? t('data.duplicateNew') : t('data.previewInvalid')}
                  </span>
                )}
              </div>
            )
          })
        )}
      </div>
      {previewTotalPages > 1 && (
        <div className="import-preview-pager">
          <button
            type="button"
            className="btn btn-ghost btn-small"
            disabled={previewCurrentPage <= 1}
            onClick={() => onPreviewPageChange(Math.max(1, previewCurrentPage - 1))}
          >
            {t('data.previewPrev')}
          </button>
          <span>
            {t('data.previewPageInfo', {
              page: previewCurrentPage,
              total: previewTotalPages,
            })}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            disabled={previewCurrentPage >= previewTotalPages}
            onClick={() =>
              onPreviewPageChange(
                Math.min(previewTotalPages, previewCurrentPage + 1),
              )
            }
          >
            {t('data.previewNext')}
          </button>
        </div>
      )}
    </section>
  )
}
