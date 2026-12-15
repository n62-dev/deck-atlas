import { describe, expect, it } from 'vitest'
import { begin, change } from './running'
import type { Entry } from './timeline'
import { warningsOf } from './warnings'

type Change = Entry extends infer E ? (E extends Entry ? Omit<E, 'at'> : never) : never

function seatAfter(...changes: Change[]) {
  let running = begin({ startingLife: 40, commanders: [1, 1, 1] })
  changes.forEach((entry, at) => { running = change(running, { ...entry, at: at * 10_000 } as never) })
  return running.table.seats[0]
}

describe('warnings', () => {
  it('are none for a fresh seat', () => {
    expect(warningsOf(seatAfter())).toEqual([])
  })

  it('start below 15 life and reach 1 at 0', () => {
    expect(warningsOf(seatAfter({ kind: 'life', seat: 0, delta: -25 }))).toEqual([])
    expect(warningsOf(seatAfter({ kind: 'life', seat: 0, delta: -26 }))[0]).toMatchObject({ kind: 'life' })
    expect(warningsOf(seatAfter({ kind: 'life', seat: 0, delta: -40 }))).toEqual([{ kind: 'life', danger: 1 }])
  })

  it('start above 6 poison and reach 1 at 10', () => {
    expect(warningsOf(seatAfter({ kind: 'poison', seat: 0, delta: 6 }))).toEqual([])
    expect(warningsOf(seatAfter({ kind: 'poison', seat: 0, delta: 7 }))).toEqual([{ kind: 'poison', danger: 0.25 }])
    expect(warningsOf(seatAfter({ kind: 'poison', seat: 0, delta: 10 }))).toEqual([{ kind: 'poison', danger: 1 }])
  })

  it('start at 12 damage from one commander, not from two together', () => {
    const hit = (from: number, delta: number) => ({ kind: 'commander-damage' as const, seat: 0, from, commander: 0, delta })
    expect(warningsOf(seatAfter(hit(1, 8), hit(2, 8)))).toEqual([])
    expect(warningsOf(seatAfter(hit(1, 12)))).toMatchObject([{ kind: 'commander-damage', danger: 0.1 }])
    expect(warningsOf(seatAfter(hit(1, 21)))).toMatchObject([{ kind: 'commander-damage', danger: 1 }])
  })

  it('put the one closest to knocking out first', () => {
    const warnings = warningsOf(seatAfter({ kind: 'life', seat: 0, delta: -26 }, { kind: 'poison', seat: 0, delta: 9 }))
    expect(warnings.map(warning => warning.kind)).toEqual(['poison', 'life'])
  })
})
