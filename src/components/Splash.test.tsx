// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { Splash } from './Splash'

afterEach(cleanup)

describe('Splash', () => {
  it('показывает логотип с кандзи 言', () => {
    render(<Splash />)

    expect(screen.getByText('言')).toBeTruthy()
    expect(screen.queryByText('あ')).toBeNull()
  })
})
