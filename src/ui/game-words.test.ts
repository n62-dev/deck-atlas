import { describe, expect, it } from 'vitest'
import { WINNING_MOVE_TYPES } from '../core/records'
import { listOf, MOVE_TYPES } from './game-words'

describe('words for a game', () => {
  it('has a chip for every type of winning move', () => {
    expect(MOVE_TYPES.map(([type]) => type)).toEqual([...WINNING_MOVE_TYPES])
  })

  it('lists names', () => {
    expect([[], ['Anna'], ['Anna', 'Ben'], ['Anna', 'Ben', 'Cy']].map(listOf)).toEqual(['', 'Anna', 'Anna and Ben', 'Anna, Ben and Cy'])
  })
})
