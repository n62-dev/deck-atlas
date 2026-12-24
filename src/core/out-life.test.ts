import { describe, expect, it } from 'vitest'
import { outLife } from './out-life'
import { begin, change } from './running'
import type { Change } from './timeline'

/** The life of whoever went out last, after these changes. */
function lifeOf(entries: Change[], sides = [0, 1, 2, 3]) {
  let running = begin({ startingLife: 40, commanders: [1, 1, 1, 1], sides })
  entries.forEach((entry, at) => { running = change(running, { ...entry, at: at * 5000 } as never) })
  return outLife(running, running.timeline.findLastIndex(entry => entry.kind === 'knock-out'))
}
const hurt = (delta: number, seat = 0): Change => ({ kind: 'life', seat, delta })
const out: Change = { kind: 'knock-out', seat: 0, how: 'life' }
const still: Change = { kind: 'still-in', seat: 0 }
const cantLose = (on: boolean, seat = 0): Change => ({ kind: 'cant-lose', seat, on })

describe('the life someone went out with', () => {
  it('is below 0 after "Still in" or "Can\'t lose", also once that is off again', () => {
    expect(lifeOf([hurt(-40), still, hurt(-4), out])).toBe(-4)
    expect(lifeOf([cantLose(true), hurt(-47), cantLose(false), out])).toBe(-7)
    expect(lifeOf([cantLose(true), hurt(-47), out])).toBe(-7)
  })

  it('is 0 for a normal death, however big the last hit, and for one that came back up before', () => {
    expect(lifeOf([hurt(-45), out])).toBe(0)
    expect(lifeOf([hurt(-37), { kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: 9 }, out])).toBe(0)
    expect(lifeOf([hurt(-40), still, out])).toBe(0)
    expect(lifeOf([hurt(-40), still, hurt(-4), hurt(9), hurt(-9), out])).toBe(0)
  })

  it('is told only for a knock-out by life', () => {
    expect(lifeOf([cantLose(true), hurt(-47), { ...out, how: 'gave-up' } as Change])).toBeNull()
    expect(lifeOf([hurt(-1)])).toBeNull()
  })

  it('is the team\'s in Two-Headed Giant, whoever of them was tapped', () => {
    expect(lifeOf([cantLose(true, 3), hurt(-46, 3), out], [0, 1, 1, 0])).toBe(-6)
  })
})
