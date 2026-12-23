import { describe, expect, it } from 'vitest'
import { partsForFlags } from './storage'
import { createTextDocument } from './texts'
import { makeData, makeSavedSession } from '../test/factories'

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
      session: false,
    })

    expect(parts.content?.stories).toEqual([story])
    expect(parts.content?.texts[0]).toMatchObject({
      storyId: 'story-1',
      source: 'https://example.com',
    })
  })

  it('хранит снимок незавершённой сессии отдельной частью', () => {
    const session = makeSavedSession()
    const data = makeData({ activeSession: session })
    const flags = {
      content: false,
      settings: false,
      progress: false,
      history: false,
      session: true,
    }

    expect(partsForFlags(data, flags).session).toEqual(session)
    expect(partsForFlags(makeData(), flags).session).toBeNull()
  })
})
