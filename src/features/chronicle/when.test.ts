import { expect, it } from 'vitest'
import { dayOf, timeOf } from './when'

it('writes a night’s day and a game’s times', () => {
  expect(dayOf(new Date(2026, 11, 11))).toBe('Fri 11 Dec')
  expect(dayOf(new Date(2026, 8, 6), true)).toBe('Sun 6 Sep 2026')
  expect([new Date(2026, 11, 11, 20, 5), new Date(2026, 11, 12, 0, 20)].map(date => timeOf(date.getTime()))).toEqual(['20:05', '00:20'])
})
