import { describe, expect, it } from 'vitest'
import { setupFor } from './game-types'
import { begin, change, undo, type Running } from './running'
import { bonusesLeft, bonusOf } from './table'
import type { Change, Direction, Entry } from './timeline'
import { balanceWords, OLD_BALANCE, turnPosition, type Bonus } from './turn-order'

describe('turn order', () => {
  it('works out the order of play from the first seat and the direction', () => {
    expect([0, 1, 2, 3].map(i => turnPosition(i, 1, 'clockwise', 4))).toEqual([3, 0, 1, 2])
    expect([0, 1, 2, 3].map(i => turnPosition(i, 1, 'counterclockwise', 4))).toEqual([1, 0, 3, 2])
  })

  it('reads games saved before 2026-12-16 with the old rule: the 3rd scries 1, the last one has the mana from 4 players', () => {
    expect([2, 3, 4, 5, 6].map(OLD_BALANCE)).toEqual([
      [null, null],
      [null, null, 'scry-1'],
      [null, null, 'scry-1', 'mana'],
      [null, null, 'scry-1', null, 'mana'],
      [null, null, 'scry-1', null, null, 'mana'],
    ])
  })

  it('says what a balance gives at the table, without the malus', () => {
    expect(balanceWords(['malus', null, 'scry-2', 'mana'])).toBe('3rd scry 2 · 4th 1 mana')
  })
})

/** A Free-for-all with turn order balance as Norman's table has it. Every change gets the next second as its time. */
function balanced(count: number, on = true) {
  const holder = {
    running: begin(setupFor('free-for-all', { startingLife: 40, commanders: Array<number>(count).fill(1), balance: on, commanderDamage: 'player' })),
    do: (..._: Change[]) => holder.running,
  }
  holder.do = (...changes) => {
    for (const next of changes) holder.running = change(holder.running, { ...next, at: holder.running.timeline.length } as Entry)
    return holder.running
  }
  return holder
}
const left = (running: Running) => running.table.seats.map((_, seat) => bonusesLeft(running.table, seat))

describe('turn order balance at the table', () => {
  /** Norman's table, by place in the turn order: what has a button at the table (the malus has none). */
  const BUTTONS: Record<number, (Bonus | null)[]> = {
    3: [null, 'scry-1', 'mana'],
    4: [null, null, 'scry-2', 'mana'],
    5: [null, null, 'scry-1', 'scry-2', 'mana'],
    6: [null, null, null, 'scry-1', 'scry-2', 'mana'],
  }

  it('gives every seat what its place in the turn order has, for every first player and both directions, 3 to 6 players', () => {
    for (const count of [3, 4, 5, 6]) {
      for (const direction of ['clockwise', 'counterclockwise'] as Direction[]) {
        for (let first = 0; first < count; first++) {
          const g = balanced(count)
          g.do({ kind: 'first', seat: first, direction })
          const expected = g.running.table.seats.map((_, seat) => {
            const bonus = BUTTONS[count][turnPosition(seat, first, direction, count)]
            return bonus ? [bonus] : []
          })
          expect(left(g.running), `${count} players, seat ${first} first, ${direction}`).toEqual(expected)
          expect(bonusOf(g.running.table, first)).toBe('malus')
        }
      }
    }
  })

  it('gives nothing until somebody was chosen to go first, and nothing when the rule is off', () => {
    expect(left(balanced(4).running)).toEqual([[], [], [], []])
    const off = balanced(4, false)
    off.do({ kind: 'first', seat: 1, direction: 'clockwise' })
    expect(left(off.running)).toEqual([[], [], [], []])
    expect(off.do({ kind: 'scry', seat: 3 }).timeline).toHaveLength(1)
  })

  it('takes a scry away when it is used or when the player\'s first turn has ended, and the mana only when it is used', () => {
    // Five players, Ben (seat 1) first, clockwise: Ben, Cleo, Dov (scry 1), Eve (scry 2), Anna (mana).
    const g = balanced(5)
    g.do({ kind: 'first', seat: 1, direction: 'clockwise' }, { kind: 'next-turn' }, { kind: 'next-turn' })
    expect(left(g.running)).toEqual([['mana'], [], [], ['scry-1'], ['scry-2']]) // Dov's turn: both scries are still there
    g.do({ kind: 'next-turn' })
    expect(left(g.running)).toEqual([['mana'], [], [], [], ['scry-2']])
    g.do({ kind: 'next-turn' }, { kind: 'next-turn' }) // Eve, then Anna, then round 2
    expect(left(g.running)).toEqual([['mana'], [], [], [], []])
    expect(g.running.table.turn).toBe(2)
  })

  it('keeps each seat\'s scry its own: the first one used doesn\'t hide the second', () => {
    const g = balanced(6)
    // Anna (seat 0) first, clockwise: Dov scries 1, Eve scries 2, Finn has the mana.
    g.do({ kind: 'first', seat: 0, direction: 'clockwise' }, { kind: 'scry', seat: 3 })
    expect(left(g.running)).toEqual([[], [], [], [], ['scry-2'], ['mana']])
    g.do({ kind: 'scry', seat: 4 }, { kind: 'bonus-mana', seat: 5 })
    expect(left(g.running)).toEqual([[], [], [], [], [], []])
    expect(g.running.timeline.map(entry => entry.kind)).toEqual(['first', 'scry', 'scry', 'bonus-mana'])
  })

  it('records an entry only for whoever has it, and only once, and undo gives it back', () => {
    const g = balanced(4)
    // Ben (seat 1) first, clockwise: Dov (seat 3) scries 2, Anna (seat 0) has the mana.
    g.do({ kind: 'first', seat: 1, direction: 'clockwise' })
    g.do({ kind: 'scry', seat: 0 }, { kind: 'bonus-mana', seat: 2 }, { kind: 'scry', seat: 1 }, { kind: 'scry', seat: 3 }, { kind: 'scry', seat: 3 }, { kind: 'bonus-mana', seat: 0 }, { kind: 'bonus-mana', seat: 0 })
    expect(g.running.timeline.map(entry => entry.kind)).toEqual(['first', 'scry', 'bonus-mana'])
    expect(left(undo(g.running))).toEqual([['mana'], [], [], []])
    expect(left(undo(undo(g.running)))).toEqual([['mana'], [], [], ['scry-2']])
  })

  it('gives nothing to someone who is out', () => {
    const g = balanced(4)
    g.do({ kind: 'first', seat: 1, direction: 'clockwise' }, { kind: 'knock-out', seat: 3, how: 'gave-up' })
    expect(left(g.running)).toEqual([['mana'], [], [], []])
  })
})
