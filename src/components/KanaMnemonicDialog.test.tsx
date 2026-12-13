// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { KanaMnemonicDialog } from './KanaMnemonicDialog'

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

afterEach(cleanup)

describe('KanaMnemonicDialog', () => {
  it('сохраняет мнемонику и заметку', () => {
    const onSave = vi.fn()
    render(
      <KanaMnemonicDialog
        kana="あ"
        romaji="a"
        mnemonic=""
        note=""
        onSave={onSave}
        onClose={() => {}}
      />,
    )

    fireEvent.change(screen.getByLabelText('kanaMap.mnemonicLabel'), {
      target: { value: 'похожа на рот' },
    })
    fireEvent.change(screen.getByLabelText('kanaMap.noteLabel'), {
      target: { value: 'а-а-а' },
    })
    fireEvent.click(screen.getByText('common.save'))

    expect(onSave).toHaveBeenCalledWith('похожа на рот', 'а-а-а')
  })
})
