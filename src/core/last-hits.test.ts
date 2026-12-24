import { describe, expect, it } from 'vitest'
import { lastHits } from './last-hits'
import type { Entry } from './timeline'

/** Seconds, so that the lines are short. */
const life = (second: number, seat: number, delta: number): Entry => ({ at: second * 1000, kind: 'life', seat, delta })
const turn = (second: number): Entry => ({ at: second * 1000, kind: 'next-turn' })
const out = (second: number, seat = 0, how: 'life' | 'poison' = 'life'): Entry => ({ at: second * 1000, kind: 'knock-out', seat, how })
const three = [0, 1, 2]

describe('how the life ran out', () => {
  it('is trampled by one big hit, also in quick taps', () => {
    expect(lastHits([turn(0), life(5, 0, -12), out(6)], three, 0)).toBe('trampled')
    expect(lastHits([turn(0), life(5, 0, -5), life(6, 0, -5), life(7, 0, -1), out(9)], three, 0)).toBe('trampled')
    expect(lastHits([turn(0), life(5, 0, -5), life(20, 0, -5), out(21)], three, 0)).toBeNull()
  })

  it('is burned by three small hits, and not by a bigger one among them', () => {
    expect(lastHits([turn(0), life(5, 0, -3), life(20, 0, -1), life(40, 0, -2), out(41)], three, 0)).toBe('burned')
    expect(lastHits([turn(0), life(5, 0, -3), life(20, 0, -1), out(41)], three, 0)).toBeNull()
    expect(lastHits([turn(0), life(5, 0, -3), life(20, 0, -5), life(40, 0, -2), out(41)], three, 0)).toBeNull()
  })

  it('is drained when someone else gained about as much at the same moment, in either order', () => {
    expect(lastHits([turn(0), life(5, 0, -4), life(8, 2, 4), out(9)], three, 0)).toBe('drained')
    expect(lastHits([turn(0), life(5, 2, 3), life(6, 0, -4), out(9)], three, 0)).toBe('drained')
    expect(lastHits([turn(0), life(5, 0, -12), life(6, 1, 12), out(9)], three, 0)).toBe('drained')
    expect(lastHits([turn(0), life(5, 0, -4), life(30, 2, 4), out(31)], three, 0)).toBeNull()
    expect(lastHits([turn(0), life(5, 0, -4), life(6, 2, 9), out(9)], three, 0)).toBeNull()
  })

  it('looks only at the turn they went out in, and at their last time out', () => {
    expect(lastHits([turn(0), life(5, 0, -12), turn(10), life(12, 0, -1), out(13)], three, 0)).toBeNull()
    expect(lastHits([turn(0), life(5, 0, -12), out(6), { at: 7000, kind: 'back-in', seat: 0 }, turn(10), life(12, 0, -1), out(13)], three, 0)).toBeNull()
  })

  it('takes a correction off the hit it belongs to', () => {
    expect(lastHits([turn(0), life(5, 0, -12), life(6, 0, 4), out(9)], three, 0)).toBeNull()
  })

  it('counts commander damage as a hit, and a teammate’s life as their own', () => {
    expect(lastHits([turn(0), { at: 5000, kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: 11 }, out(6)], three, 0)).toBe('trampled')
    expect(lastHits([turn(0), life(5, 1, -12), out(6, 0)], [0, 0, 1, 1], 1)).toBe('trampled')
  })

  it('says nothing for another reason, without a hit, or for someone still in', () => {
    expect(lastHits([turn(0), life(5, 0, -12), out(6, 0, 'poison')], three, 0)).toBeNull()
    expect(lastHits([turn(0), out(6)], three, 0)).toBeNull()
    expect(lastHits([turn(0), life(5, 0, -12)], three, 0)).toBeNull()
  })
})
