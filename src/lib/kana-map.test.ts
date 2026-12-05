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

  it('«Снова» и «Трудно» — due', () => {
    for (const lastRating of ['again', 'hard'] as const) {
      expect(
        kanaCellStatus(
          makeCard({
            srs: makeSrs({
              introduced: true,
              lastRating,
              interval: lastRating === 'again' ? 10 / 1440 : 0.5,
              due: NOW + DAY / 2,
            }),
          }),
          NOW,
        ),
      ).toBe('due')
    }
  })

  it('«Хорошо» — learning, «Легко» — learned', () => {
    expect(
      kanaCellStatus(
        makeCard({
          srs: makeSrs({
            introduced: true,
            lastRating: 'good',
            interval: 1,
            due: NOW + DAY,
          }),
        }),
        NOW,
      ),
    ).toBe('learning')
    expect(
      kanaCellStatus(
        makeCard({
          srs: makeSrs({
            introduced: true,
            lastRating: 'easy',
            interval: 3,
            due: NOW + 3 * DAY,
          }),
        }),
        NOW,
      ),
    ).toBe('learned')
  })

  it('просроченная карточка — due, даже если последняя оценка «Легко»', () => {
    expect(
      kanaCellStatus(
        makeCard({
          srs: makeSrs({
            introduced: true,
            lastRating: 'easy',
            interval: 30,
            due: NOW - DAY,
          }),
        }),
        NOW,
      ),
    ).toBe('due')
  })

  it('старые карточки без lastRating выводятся по интервалу', () => {
    const statusFor = (interval: number) =>
      kanaCellStatus(
        makeCard({
          srs: makeSrs({
            introduced: true,
            interval,
            due: NOW + interval * DAY,
          }),
        }),
        NOW,
      )
    expect(statusFor(0.5)).toBe('due')
    expect(statusFor(1)).toBe('learning')
    expect(statusFor(3)).toBe('learned')
  })
})
