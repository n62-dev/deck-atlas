import { expect, it } from 'vitest'
import { eveningOf } from './evening'

const at = (time: string) => new Date(time).getTime()
const day = (time: string) => eveningOf(at(time)).toDateString()

it('runs until 6 in the morning', () => {
  expect(day('2026-12-11T20:00')).toBe(new Date('2026-12-11T00:00').toDateString())
  expect(day('2026-12-12T00:20')).toBe(new Date('2026-12-11T00:00').toDateString())
  expect(day('2026-12-12T05:59')).toBe(new Date('2026-12-11T00:00').toDateString())
  expect(day('2026-12-12T06:00')).toBe(new Date('2026-12-12T00:00').toDateString())
})

it('gives a game after midnight on New Year’s Day the old year', () => {
  expect(eveningOf(at('2027-01-01T00:20')).getFullYear()).toBe(2026)
  expect(eveningOf(at('2027-01-01T06:00')).getFullYear()).toBe(2027)
})

it('starts the evening at midnight, also on the night the clocks change', () => {
  // In most of Europe the clocks go forward at 2:00 on 28 March 2027 and back at 3:00 on 31 October 2027.
  for (const time of ['2027-03-28T03:30', '2027-10-31T02:30', '2027-10-31T05:30']) {
    const evening = eveningOf(at(time))
    expect([evening.getDate(), evening.getHours(), evening.getMinutes()]).toEqual([new Date(at(time)).getDate() - 1, 0, 0])
  }
})
