import { useEffect, useMemo, useState } from 'react'
import type { TextDocument } from '../types'
import { useStore } from '../state/store'
import { useI18n } from '../lib/i18n-react'
import { trashText } from '../lib/trash'
import { ConfirmDialog } from '../components/Modal'
import { Icon } from '../components/Icon'
import { Select } from '../components/Select'
import { TextForm } from '../components/TextForm'
import { TextReader } from '../components/TextReader'

function textPreview(body: string): string {
  const compact = body.replace(/\s+/g, ' ').trim()
  return compact.length > 240 ? `${compact.slice(0, 240)}…` : compact
}

interface FormState {
  text?: TextDocument
  initialStoryId?: string
}

export function Texts() {
  const { data, update } = useStore()
  const { t, locale } = useI18n()
  const [form, setForm] = useState<FormState | null>(null)
  const [openTextId, setOpenTextId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<TextDocument | null>(null)
  const [storyFilter, setStoryFilter] = useState('all')
  const [notice, setNotice] = useState<string | null>(null)

  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale.intl, { dateStyle: 'medium' }),
    [locale.intl],
  )
  const stories = useMemo(
    () => [...data.stories].sort((a, b) => a.createdAt - b.createdAt),
    [data.stories],
  )
  const texts = useMemo(
    () => [...data.texts].sort((a, b) => b.createdAt - a.createdAt),
    [data.texts],
  )
  const groups = useMemo(() => {
    const byStory = new Map<string, TextDocument[]>()
    const other: TextDocument[] = []
    const storyIds = new Set(stories.map((story) => story.id))

    for (const text of texts) {
      if (text.storyId && storyIds.has(text.storyId)) {
        const list = byStory.get(text.storyId) ?? []
        list.push(text)
        byStory.set(text.storyId, list)
      } else {
        other.push(text)
      }
    }

    return {
      byStory,
      other,
      visibleStories: stories.filter((story) => byStory.has(story.id)),
    }
  }, [stories, texts])

  const isStoryFilter =
    storyFilter !== 'all' &&
    storyFilter !== 'none' &&
    groups.visibleStories.some((story) => story.id === storyFilter)

  useEffect(() => {
    if (
      storyFilter !== 'all' &&
      storyFilter !== 'none' &&
      !groups.visibleStories.some((story) => story.id === storyFilter)
    ) {
      setStoryFilter('all')
    }
  }, [groups.visibleStories, storyFilter])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const openText = openTextId
    ? data.texts.find((text) => text.id === openTextId)
    : undefined

  if (openText) {
    return <TextReader text={openText} onBack={() => setOpenTextId(null)} />
  }

  const startCreate = () => {
    setForm({
      initialStoryId: isStoryFilter ? storyFilter : undefined,
    })
  }

  const visibleStories =
    storyFilter === 'all'
      ? groups.visibleStories
      : isStoryFilter
        ? groups.visibleStories.filter((story) => story.id === storyFilter)
        : []
  const showOther =
    (storyFilter === 'all' || storyFilter === 'none') &&
    (groups.other.length > 0 ||
      groups.visibleStories.length === 0 ||
      storyFilter === 'none')

  const renderCard = (text: TextDocument) => (
    <article className="text-card" key={text.id}>
      <button
        type="button"
        className="text-card-open"
        onClick={() => setOpenTextId(text.id)}
      >
        <span className="text-card-head">
          <span className="text-card-icon" aria-hidden="true">
            <Icon name="text" size={19} />
          </span>
          <span className="text-card-copy">
            <span className="text-card-title">{text.title}</span>
            <span className="text-card-date">
              {t('texts.createdAt', {
                date: dateFormat.format(text.createdAt),
              })}
            </span>
          </span>
        </span>
        <span className="text-card-preview">{textPreview(text.body)}</span>
      </button>
      <div className="text-card-actions">
        <button
          type="button"
          className="icon-btn text-card-action"
          onClick={() => setForm({ text })}
          title={t('texts.editText')}
          aria-label={t('texts.editText')}
        >
          <Icon name="pencil" size={15} />
        </button>
        <button
          type="button"
          className="icon-btn text-card-action text-card-action--danger"
          onClick={() => setDeleteTarget(text)}
          title={t('texts.deleteText')}
          aria-label={t('texts.deleteText')}
        >
          <Icon name="trash" size={15} />
        </button>
      </div>
    </article>
  )

  return (
    <div className="page texts-page">
      <header className="page-head">
        <div>
          <div className="eyebrow">{t('texts.eyebrow')}</div>
          <h1>{t('texts.title')}</h1>
          <p className="page-sub">{t('texts.subtitle')}</p>
        </div>
        <div className="page-head-actions">
          <button className="btn btn-primary" onClick={startCreate}>
            <Icon name="plus" size={18} />
            {t('texts.new')}
          </button>
        </div>
      </header>

      {notice && (
        <p className="notice">
          <Icon name="check" size={15} />
          <span>{notice}</span>
        </p>
      )}

      <section className="texts-library">
        <div className="texts-list-head">
          <h2>{t('texts.listTitle')}</h2>
          {groups.visibleStories.length > 0 && (
            <Select
              className="texts-story-filter"
              aria-label={t('texts.filterByStory')}
              value={storyFilter}
              onChange={(event) => setStoryFilter(event.target.value)}
            >
              <option value="all">{t('texts.allStories')}</option>
              {groups.visibleStories.map((story) => (
                <option key={story.id} value={story.id}>
                  {story.title}
                </option>
              ))}
              <option value="none">{t('texts.noStory')}</option>
            </Select>
          )}
        </div>

        {visibleStories.map((story) => {
          const storyTexts = groups.byStory.get(story.id) ?? []
          return (
            <section className="texts-story" key={story.id}>
              <div className="texts-story-head">
                <h3>{story.title}</h3>
                <span className="badge badge-soft">{storyTexts.length}</span>
              </div>
              <div className="texts-grid">{storyTexts.map(renderCard)}</div>
            </section>
          )
        })}

        {showOther && (
          <section className="texts-story texts-story--other">
            <div className="texts-story-head">
              <h3>{t('texts.otherTexts')}</h3>
              {groups.other.length > 0 && (
                <span className="badge badge-soft">{groups.other.length}</span>
              )}
            </div>
            <div className="texts-grid">
              {groups.other.map(renderCard)}
              <button className="deck-new text-new" onClick={startCreate}>
                <span className="deck-new-icon">
                  <Icon name="plus" size={20} />
                </span>
                <strong>{t('texts.newCardTitle')}</strong>
                <span>{t('texts.newCardHint')}</span>
              </button>
            </div>
          </section>
        )}
      </section>

      {form && (
        <TextForm
          key={form.text?.id ?? `new-${form.initialStoryId ?? 'none'}`}
          text={form.text}
          initialStoryId={form.initialStoryId}
          onClose={() => setForm(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={t('texts.deleteTitle')}
          text={t('texts.deleteConfirm', { title: deleteTarget.title })}
          confirmLabel={t('common.delete')}
          danger
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => {
            update((current) => trashText(current, deleteTarget.id))
            setNotice(t('texts.movedToTrash'))
          }}
        />
      )}
    </div>
  )
}
