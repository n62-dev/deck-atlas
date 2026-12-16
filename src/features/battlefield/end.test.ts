import { describe, expect, it } from 'vitest'
import { WINNING_MOVE_TYPES } from '../../core/records'
import { duration, listOf, MOVE_TYPES, ordinal } from './end'

describe('words for the end screen', () => {
  it('has a chip for every type of winning move', () => {
    expect(MOVE_TYPES.map(([type]) => type)).toEqual([...WINNING_MOVE_TYPES])
  })

  it('writes places', () => {
    expect([1, 2, 3, 4, 6, 11, 12, 13, 21, 22].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '6th', '11th', '12th', '13th', '21st', '22nd'])
  })

  it('writes how long a game took', () => {
    expect([0, 29_000, 31_000, 47 * 60_000, 60 * 60_000, 95 * 60_000].map(duration)).toEqual(['under a minute', 'under a minute', '1 min', '47 min', '1 h 0 min', '1 h 35 min'])
  })

  it('lists names', () => {
    expect([[], ['Anna'], ['Anna', 'Ben'], ['Anna', 'Ben', 'Cy']].map(listOf)).toEqual(['', 'Anna', 'Anna and Ben', 'Anna, Ben and Cy'])
  })
})
