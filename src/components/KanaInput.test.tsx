// @vitest-environment jsdom
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { KanaInput } from './KanaInput'

vi.mock('../lib/i18n-react', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

function Harness({ mode = 'hiragana' }: { mode?: 'hiragana' | 'katakana' }) {
  const [value, setValue] = useState('')
  return (
    <KanaInput
      id="kana"
      value={value}
      onChange={setValue}
      mode={mode}
      onModeChange={() => {}}
    />
  )
}

afterEach(cleanup)

describe('KanaInput', () => {
  it('переводит латинские знаки препинания в японские', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.type(screen.getByRole('textbox'), 'hai, genki desu.')
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe(
      'はい、 げんき です。',
    )
  })

  it('работает с катаканой', async () => {
    const user = userEvent.setup()
    render(<Harness mode="katakana" />)

    await user.type(screen.getByRole('textbox'), 'genki?')
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('ゲンキ？')
  })

  it('принимает кириллицу', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.type(screen.getByRole('textbox'), 'ку')
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('く')
  })

  it('принимает чи как ち', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.type(screen.getByRole('textbox'), 'кочира')
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('こちら')
  })

  it('повторяет гласную в хирагане без знака ー', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.type(screen.getByRole('textbox'), 'тоои')
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('とおい')
  })

  it('не путает ё с долгой гласной', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.type(screen.getByRole('textbox'), 'оёгу')
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('およぐ')
  })

  it('понимает разделитель для ん', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.type(screen.getByRole('textbox'), 'нъа')
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('んあ')
  })

  it('сразу превращает конечную н в ん', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.type(screen.getByRole('textbox'), 'кун')
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('くん')
  })

  it('переосмысляет ん при вводе гласной', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.type(screen.getByRole('textbox'), 'куна')
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('くな')
  })

  it('учитывает режим для ди', async () => {
    const user = userEvent.setup()
    render(<Harness mode="katakana" />)

    await user.type(screen.getByRole('textbox'), 'ди')
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('ディ')
  })
})
