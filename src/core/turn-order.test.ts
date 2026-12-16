import { describe, expect, it } from 'vitest'
import { bonusesAt, turnPosition } from './turn-order'

describe('turn order', () => {
  it('works out the order of play from the first seat and the direction', () => {
    expect([0, 1, 2, 3].map(i => turnPosition(i, 1, 'clockwise', 4))).toEqual([3, 0, 1, 2])
    expect([0, 1, 2, 3].map(i => turnPosition(i, 1, 'counterclockwise', 4))).toEqual([1, 0, 3, 2])
  })

  it('gives the 3rd player a scry, and the last one a mana if there are more than 3', () => {
    expect([2, 3, 4, 5, 6].map(count => Array.from({ length: count }, (_, position) => bonusesAt(position, count)))).toEqual([
      [[], []],
      [[], [], ['scry']],
      [[], [], ['scry'], ['mana']],
      [[], [], ['scry'], [], ['mana']],
      [[], [], ['scry'], [], [], ['mana']],
    ])
  })
})
