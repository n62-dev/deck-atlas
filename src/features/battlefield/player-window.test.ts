import { describe, expect, it } from 'vitest'
import { begin, change } from '../../core/running'
import { COUNTER_TARGETS, entryFor, stepOf, valueOf, type Target } from './player-window'

const targets: Target[] = [
  { kind: 'damage', from: 1, commander: 1 }, { kind: 'poison' }, { kind: 'tax', commander: 0 }, ...COUNTER_TARGETS,
]

describe('the numbers of the player window', () => {
  it('go up by one, and tax by two', () => {
    expect(targets.map(stepOf)).toEqual([1, 1, 2, 1, 1, 1, 1])
  })

  it('each change what they read: a tap adds, a correction takes it back', () => {
    let running = begin({ startingLife: 40, commanders: [1, 2] })
    for (const target of targets) {
      const before = valueOf(target, running.table.seats[0])
      running = change(running, { ...entryFor(target, 0, 3), at: 1_000_000 })
      expect(valueOf(target, running.table.seats[0])).toBe(before + 3)
      running = change(running, { ...entryFor(target, 0, -3), at: 2_000_000 })
      expect(valueOf(target, running.table.seats[0])).toBe(before)
    }
  })

  it('do not go below 0', () => {
    const running = begin({ startingLife: 40, commanders: [1, 1] })
    for (const target of targets.filter(target => target.kind !== 'damage')) {
      expect(change(running, { ...entryFor(target, 0, -1), at: 0 })).toBe(running)
    }
  })

  it('read 0 for a commander that is not there', () => {
    expect(valueOf({ kind: 'damage', from: 1, commander: 1 }, begin({ startingLife: 40, commanders: [1, 1] }).table.seats[0])).toBe(0)
  })
})
