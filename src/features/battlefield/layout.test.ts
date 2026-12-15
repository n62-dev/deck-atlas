import { describe, expect, it } from 'vitest'
import { GRID_COLUMNS, seatsFor } from './layout'

describe('table layout', () => {
  it.each([2, 3, 4, 5, 6])('seats %i players in two full rows, the top one turned around', count => {
    const seats = seatsFor(count)
    const width = (rotate: boolean) =>
      seats.filter(seat => seat.rotate === rotate).reduce((sum, seat) => sum + seat.columns, 0)

    expect(seats).toHaveLength(count)
    expect(seats[0].rotate).toBe(true)
    expect(seats.at(-1)?.rotate).toBe(false)
    expect(width(true)).toBe(GRID_COLUMNS)
    expect(width(false)).toBe(GRID_COLUMNS)
  })
})
