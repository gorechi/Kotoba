// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Texts } from './Texts'
import { createTextDocument } from '../lib/texts'

const { store } = vi.hoisted(() => ({
  store: {
    data: {
      texts: [] as unknown[],
      cards: [] as unknown[],
      decks: [] as unknown[],
      stories: [] as unknown[],
      trash: [] as unknown[],
      settings: { trashRetentionDays: 10 },
    },
    update: vi.fn(),
    trackWork: vi.fn(),
  },
}))

vi.mock('../state/store', () => ({
  useStore: () => store,
}))

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: { intl: 'en-US' },
  }),
}))

beforeEach(() => {
  store.data = {
    texts: [],
    cards: [],
    decks: [],
    stories: [],
    trash: [],
    settings: { trashRetentionDays: 10 },
  }
  store.update.mockClear()
  store.trackWork.mockClear()
})

afterEach(cleanup)

describe('Texts', () => {
  it('показывает форму только после нажатия «Загрузить текст»', () => {
    render(<Texts />)

    expect(screen.queryByLabelText('texts.nameLabel')).toBeNull()
    fireEvent.click(screen.getByText('texts.new'))
    expect(screen.getByLabelText('texts.nameLabel')).toBeTruthy()
  })

  it('показывает пустую карточку создания текста', () => {
    render(<Texts />)

    fireEvent.click(screen.getByText('texts.newCardTitle'))
    expect(screen.getByLabelText('texts.nameLabel')).toBeTruthy()
  })

  it('добавляет вставленный текст', () => {
    render(<Texts />)
    fireEvent.click(screen.getByText('texts.new'))

    fireEvent.change(screen.getByLabelText('texts.nameLabel'), {
      target: { value: 'Тест' },
    })
    fireEvent.change(screen.getByLabelText('texts.bodyLabel'), {
      target: { value: 'こんにちは' },
    })
    fireEvent.click(screen.getByText('texts.add'))

    expect(store.update).toHaveBeenCalledTimes(1)
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      texts: { title: string; body: string }[]
    }
    const next = update(store.data)
    expect(next.texts[0]).toMatchObject({ title: 'Тест', body: 'こんにちは' })
    expect(store.trackWork).toHaveBeenCalledTimes(1)
  })

  it('требует название и текст', () => {
    render(<Texts />)
    fireEvent.click(screen.getByText('texts.new'))

    fireEvent.click(screen.getByText('texts.add'))
    expect(screen.getByText('texts.nameError')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('texts.nameLabel'), {
      target: { value: 'Название' },
    })
    fireEvent.click(screen.getByText('texts.add'))
    expect(screen.getByText('texts.bodyError')).toBeTruthy()
    expect(store.update).not.toHaveBeenCalled()
  })

  it('показывает загруженные тексты карточками', () => {
    store.data = {
      texts: [createTextDocument('吾輩は猫である', '吾輩は猫である。名前はまだ無い。', 1)],
      cards: [],
      decks: [],
      stories: [],
      trash: [],
      settings: { trashRetentionDays: 10 },
    }
    render(<Texts />)

    expect(screen.getByText('吾輩は猫である')).toBeTruthy()
    expect(screen.getByText(/吾輩は猫である。名前はまだ無い。/)).toBeTruthy()

    fireEvent.click(screen.getByText('吾輩は猫である'))
    expect(screen.getByText('texts.back')).toBeTruthy()
  })

  it('загружает текст из .txt файла', async () => {
    render(<Texts />)
    fireEvent.click(screen.getByText('texts.new'))
    const input = document.querySelector('input[type=file]') as HTMLInputElement
    const file = new File(['こんにちは'], 'sample.txt', { type: 'text/plain' })

    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect((screen.getByLabelText('texts.nameLabel') as HTMLInputElement).value).toBe(
        'sample',
      )
    })
    expect((screen.getByLabelText('texts.bodyLabel') as HTMLTextAreaElement).value).toBe(
      'こんにちは',
    )
  })

  it('отклоняет файлы не .txt', () => {
    render(<Texts />)
    fireEvent.click(screen.getByText('texts.new'))
    const input = document.querySelector('input[type=file]') as HTMLInputElement

    fireEvent.change(input, {
      target: { files: [new File(['x'], 'sample.md', { type: 'text/markdown' })] },
    })

    expect(screen.getByText('texts.fileTypeError')).toBeTruthy()
  })

  it('показывает истории, а прочие тексты — внизу', () => {
    const story = { id: 'story-1', title: 'История', createdAt: 1 }
    const inStory = createTextDocument('В истории', 'はい。', 3, [], [], {
      storyId: 'story-1',
    })
    const other = createTextDocument('Без истории', 'いいえ。', 2)
    store.data = {
      texts: [other, inStory],
      stories: [story],
      cards: [],
      decks: [],
      trash: [],
      settings: { trashRetentionDays: 10 },
    }

    render(<Texts />)

    expect(
      screen.getByRole('heading', { level: 3, name: 'История' }),
    ).toBeTruthy()
    expect(
      screen.getByRole('heading', { level: 3, name: 'texts.otherTexts' }),
    ).toBeTruthy()
    expect(
      document.body.innerHTML.indexOf('В истории'),
    ).toBeLessThan(document.body.innerHTML.indexOf('Без истории'))
  })

  it('показывает «Прочие тексты» с созданием при фильтре «Все»', () => {
    const story = { id: 'story-1', title: 'История', createdAt: 1 }
    store.data = {
      texts: [
        createTextDocument('В истории', 'はい。', 3, [], [], {
          storyId: 'story-1',
        }),
      ],
      stories: [story],
      cards: [],
      decks: [],
      trash: [],
      settings: { trashRetentionDays: 10 },
    }

    render(<Texts />)

    expect(
      screen.getByRole('heading', { level: 3, name: 'texts.otherTexts' }),
    ).toBeTruthy()
    expect(screen.getByText('texts.newCardTitle')).toBeTruthy()
  })

  it('фильтрует тексты по истории', () => {
    const story = { id: 'story-1', title: 'История', createdAt: 1 }
    store.data = {
      texts: [
        createTextDocument('В истории', 'はい。', 3, [], [], {
          storyId: 'story-1',
        }),
        createTextDocument('Без истории', 'いいえ。', 2),
      ],
      stories: [story],
      cards: [],
      decks: [],
      trash: [],
      settings: { trashRetentionDays: 10 },
    }

    render(<Texts />)
    fireEvent.click(screen.getByLabelText('texts.filterByStory'))
    fireEvent.click(screen.getByRole('option', { name: 'История' }))

    expect(screen.getByText('В истории')).toBeTruthy()
    expect(screen.queryByText('Без истории')).toBeNull()
    expect(
      screen.queryByRole('heading', { level: 3, name: 'texts.otherTexts' }),
    ).toBeNull()
  })

  it('добавляет текст с источником и новой историей', () => {
    render(<Texts />)
    fireEvent.click(screen.getByText('texts.new'))

    fireEvent.change(screen.getByLabelText('texts.nameLabel'), {
      target: { value: 'Новый текст' },
    })
    fireEvent.change(screen.getByLabelText('texts.bodyLabel'), {
      target: { value: 'はい。' },
    })
    fireEvent.change(screen.getByLabelText('texts.sourceLabel'), {
      target: { value: ' https://example.com ' },
    })
    fireEvent.change(screen.getByLabelText('texts.storyLabel'), {
      target: { value: 'История' },
    })
    fireEvent.click(screen.getByText('texts.add'))

    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      texts: { title: string; source?: string; storyId?: string }[]
      stories: { id: string; title: string }[]
    }
    const next = update(store.data)
    expect(next.stories[0].title).toBe('История')
    expect(next.texts[0]).toMatchObject({
      title: 'Новый текст',
      source: 'https://example.com',
      storyId: next.stories[0].id,
    })
  })

  it('выбирает существующую историю из выпадающего списка', () => {
    const story = { id: 'story-1', title: 'История', createdAt: 1 }
    store.data = {
      texts: [],
      stories: [story],
      cards: [],
      decks: [],
      trash: [],
      settings: { trashRetentionDays: 10 },
    }

    render(<Texts />)
    fireEvent.click(screen.getByText('texts.new'))
    fireEvent.change(screen.getByLabelText('texts.nameLabel'), {
      target: { value: 'Текст' },
    })
    fireEvent.change(screen.getByLabelText('texts.bodyLabel'), {
      target: { value: 'はい。' },
    })

    const storyInput = screen.getByLabelText('texts.storyLabel')
    fireEvent.click(storyInput)
    fireEvent.click(screen.getByRole('option', { name: 'История' }))
    expect((storyInput as HTMLInputElement).value).toBe('История')

    fireEvent.click(screen.getByText('texts.add'))
    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      texts: { storyId?: string }[]
    }
    expect(update(store.data).texts[0].storyId).toBe('story-1')
  })

  it('открывает текст на редактирование и сохраняет изменения', () => {
    const text = createTextDocument(
      'Старый',
      'はい。',
      1,
      [],
      [],
      { source: 'https://example.com' },
    )
    store.data = {
      texts: [text],
      stories: [],
      cards: [],
      decks: [],
      trash: [],
      settings: { trashRetentionDays: 10 },
    }

    render(<Texts />)
    fireEvent.click(screen.getByLabelText('texts.editText'))

    expect(screen.getByText('texts.editFormTitle')).toBeTruthy()
    expect(
      (screen.getByLabelText('texts.nameLabel') as HTMLInputElement).value,
    ).toBe('Старый')
    expect(
      (screen.getByLabelText('texts.sourceLabel') as HTMLInputElement).value,
    ).toBe('https://example.com')

    fireEvent.change(screen.getByLabelText('texts.nameLabel'), {
      target: { value: 'Новый' },
    })
    fireEvent.click(screen.getByText('common.save'))

    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      texts: { title: string }[]
    }
    expect(update(store.data).texts[0].title).toBe('Новый')
  })

  it('переносит удалённый текст в корзину', () => {
    const text = createTextDocument('Текст', 'はい。', 1)
    store.data = {
      texts: [text],
      stories: [],
      cards: [],
      decks: [],
      trash: [],
      settings: { trashRetentionDays: 10 },
    }

    render(<Texts />)
    fireEvent.click(screen.getByLabelText('texts.deleteText'))
    expect(screen.getByText('texts.deleteTitle')).toBeTruthy()
    fireEvent.click(screen.getByText('common.delete'))

    const update = store.update.mock.calls[0][0] as (current: unknown) => {
      texts: unknown[]
      trash: { kind: string; text?: { id: string } }[]
    }
    const next = update(store.data)
    expect(next.texts).toHaveLength(0)
    expect(next.trash[0]).toMatchObject({ kind: 'text', text: { id: text.id } })
  })
})
