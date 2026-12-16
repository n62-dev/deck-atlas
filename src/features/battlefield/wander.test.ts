import { describe, expect, it } from 'vitest'
import { sway } from './wander'

describe('sway', () => {
  it('goes back and forth over the room at a steady speed', () => {
    expect([0, 1, 5, 9, 10, 11, 15, 19, 20, 21].map(distance => sway(distance, 10))).toEqual([0, 1, 5, 9, 10, 9, 5, 1, 0, 1])
  })

  it('stays in its place without room', () => {
    expect(sway(37, 0)).toBe(0)
    expect(sway(37, -5)).toBe(0)
  })

  it('never leaves the room', () => {
    for (let distance = 0; distance < 1000; distance += 0.37) {
      const at = sway(distance, 13.5)
      expect(at).toBeGreaterThanOrEqual(0)
      expect(at).toBeLessThanOrEqual(13.5)
    }
  })
})
