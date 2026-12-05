import { describe, expect, it } from 'vitest'
import { kanaCellStatus } from './kana-map'
import { makeCard, makeSrs } from '../test/factories'

const NOW = new Date(2026, 11, 5, 12, 0, 0).getTime()
const DAY = 86_400_000

describe('kanaCellStatus', () => {
  it('новая карточка — new', () => {
    expect(kanaCellStatus(makeCard(), NOW)).toBe('new')
    expect(kanaCellStatus(undefined, NOW)).toBe('new')
  })

  it('«Снова» и «Трудно» — due, а не learned', () => {
    expect(
      kanaCellStatus(
        makeCard({
          srs: makeSrs({ introduced: true, interval: 10 / 1440, due: NOW + 600_000 }),
        }),
        NOW,
      ),
    ).toBe('due')
    expect(
      kanaCellStatus(
        makeCard({
          srs: makeSrs({ introduced: true, interval: 0.5, due: NOW + DAY / 2 }),
        }),
        NOW,
      ),
    ).toBe('due')
  })

  it('«Хорошо» и «Легко» — learning, а не learned', () => {
    for (const interval of [1, 3]) {
      expect(
        kanaCellStatus(
          makeCard({
            srs: makeSrs({ introduced: true, interval, due: NOW + interval * DAY }),
          }),
          NOW,
        ),
      ).toBe('learning')
    }
  })

  it('просроченная карточка — due', () => {
    expect(
      kanaCellStatus(
        makeCard({
          srs: makeSrs({ introduced: true, interval: 30, due: NOW - DAY }),
        }),
        NOW,
      ),
    ).toBe('due')
  })

  it('выученная карточка — learned', () => {
    expect(
      kanaCellStatus(
        makeCard({
          srs: makeSrs({ introduced: true, interval: 21, due: NOW + 21 * DAY }),
        }),
        NOW,
      ),
    ).toBe('learned')
  })
})
