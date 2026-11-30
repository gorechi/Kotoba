import { describe, expect, it } from 'vitest'
import { partsForFlags } from './storage'
import { createTextDocument } from './texts'
import { makeData } from '../test/factories'

describe('storage content', () => {
  it('сохраняет истории и привязку текстов', () => {
    const story = { id: 'story-1', title: 'История', createdAt: 1 }
    const text = createTextDocument('Текст', 'はい。', 1, [], [], {
      storyId: story.id,
      source: 'https://example.com',
    })
    const data = makeData({ stories: [story], texts: [text] })

    const parts = partsForFlags(data, {
      content: true,
      settings: false,
      progress: false,
      history: false,
    })

    expect(parts.content?.stories).toEqual([story])
    expect(parts.content?.texts[0]).toMatchObject({
      storyId: 'story-1',
      source: 'https://example.com',
    })
  })
})
