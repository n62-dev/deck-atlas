import { describe, expect, it } from 'vitest'
import { everyoneLoses, exchangeLife, halvesOf, opponentsOf, partnersFor, proliferate, setLife, together, usualTargets, withCounters } from './actions'
import { setupFor, type GameType } from './game-types'
import { begin, change, changeStart, chosenFirst, undo, type Running } from './running'
import { shownLife } from './table'
import { isEntry, recorded, type Change, type Entry } from './timeline'

const AT = 1_000_000
const begun = (players: number, more: Change[] = [], type: GameType = 'free-for-all'): Running => {
  const teams = { 'two-headed-giant': [0, 1, 1, 0], emperor: [0, 1, 1, 1, 0, 0] } as Partial<Record<GameType, number[]>>
  const setup = setupFor(type, { startingLife: 40, commanders: Array<number>(players).fill(1), sides: teams[type], balance: false, commanderDamage: 'player' })
  return more.reduce((game, entry, i) => change(game, { ...entry, at: 10_000 * (i + 1) } as Entry), chosenFirst(begin(setup), 0, 'clockwise', 0))
}
const lives = ({ table }: Running) => table.seats.map(shownLife)
const life = (seat: number, delta: number): Change => ({ kind: 'life', seat, delta })
const out = (seat: number): Change => ({ kind: 'knock-out', seat, how: 'gave-up' })
const poison = (seat: number, delta: number): Change => ({ kind: 'poison', seat, delta })

describe('actions', () => {
  it('half of a life: both ways to round, one when it is even, none at 0 or below', () => {
    expect([40, 37, 1, 0, -3].map(halvesOf)).toEqual([[20], [18, 19], [0, 1], [], []])
  })

  it('sets life up and down, below 0 too, and writes nothing when it is that already', () => {
    const game = begun(4, [life(1, -13), { kind: 'cant-lose', seat: 2, on: true }, life(2, -45)])
    expect(lives(together(game, setLife(game.table, 1, 10), AT))).toEqual([40, 10, -5, 40])
    expect(lives(together(game, setLife(game.table, 1, 54), AT))).toEqual([40, 54, -5, 40])
    expect(lives(together(game, setLife(game.table, 2, 40), AT))).toEqual([40, 27, 40, 40])
    expect(together(game, setLife(game.table, 0, 40), AT)).toBe(game)
  })

  it('swaps life with someone still in; one Undo takes it back', () => {
    const game = begun(4, [life(0, -35), life(2, 12), out(3)])
    expect(partnersFor(game.table, 0)).toEqual([1, 2])
    const swapped = together(game, exchangeLife(game.table, 0, 2), AT)
    expect(lives(swapped)).toEqual([52, 40, 5, 40])
    expect(swapped.timeline.every(isEntry)).toBe(true)
    expect(undo(swapped)).toEqual(game)
  })

  it('Two-Headed Giant: teams swap, never teammates, and everyone losing 2 takes 4 from a team', () => {
    const game = begun(4, [life(0, -20)], 'two-headed-giant')
    const [mine, theirs] = [lives(game)[0], Math.max(...lives(game))]
    expect(partnersFor(game.table, 0)).toHaveLength(1)
    const swapped = together(game, exchangeLife(game.table, 0, partnersFor(game.table, 0)[0]), AT)
    expect(lives(swapped)[0]).toBe(theirs)
    expect(lives(swapped).filter(left => left === mine)).toHaveLength(2)
    const all = together(game, everyoneLoses(game.table, 0, 2), AT)
    expect(lives(all)).toEqual(lives(game).map(left => left - 4))
    expect(undo(all)).toEqual(game)
  })

  it('everyone loses, me too, but nobody who is out; it stops at 0', () => {
    const game = begun(4, [life(1, -38), out(3)])
    expect(lives(together(game, everyoneLoses(game.table, 0, 3), AT))).toEqual([37, 0, 37, 40])
  })

  it('proliferate: one more of every kind, no treasure; opponents with poison or rad and my own good counters come chosen', () => {
    const counter = (seat: number, name: 'energy' | 'rad' | 'treasure', delta: number): Change => ({ kind: 'counter', seat, counter: name, delta })
    const game = begun(4, [counter(0, 'energy', 2), counter(0, 'treasure', 3), poison(1, 4), counter(1, 'energy', 1), counter(2, 'energy', 5), counter(3, 'treasure', 1)])
    expect(withCounters(game.table, 0)).toEqual([0, 1, 2])
    expect(usualTargets(game.table, 0)).toEqual([0, 1])
    const grown = together(game, proliferate(game.table, [0, 1]), AT)
    expect(grown.table.seats.map(seat => [seat.poison, seat.counters.energy, seat.counters.treasure])).toEqual([[0, 3, 3], [5, 2, 0], [0, 5, 0], [0, 0, 1]])
    expect(changeStart(grown.timeline)).toBe(game.timeline.length)
    expect(undo(grown)).toEqual(game)
    // Poisoned myself, I am not chosen.
    expect(usualTargets(begun(4, [poison(0, 1), poison(1, 1)]).table, 0)).toEqual([1])
    // A finished game keeps the poison only.
    expect(recorded(grown.timeline).at(-1)).toMatchObject({ kind: 'poison', seat: 1, delta: 1 })
  })

  it('teammates who share poison add one each', () => {
    const game = begun(4, [poison(1, 3)], 'two-headed-giant')
    const seats = withCounters(game.table, 1)
    expect(seats).toHaveLength(2)
    expect(together(game, proliferate(game.table, seats), AT).table.seats[1].poison).toBe(5)
  })

  it('the random opponent is still in, in reach and not on my side', () => {
    expect(opponentsOf(begun(4, [out(2)]).table, 0)).toEqual([1, 3])
    expect(opponentsOf(begun(4, [], 'two-headed-giant').table, 0)).toHaveLength(2)
    const { table } = begun(6, [], 'emperor')
    for (let seat = 0; seat < 6; seat++) expect(opponentsOf(table, seat).every(other => table.sides[other] !== table.sides[seat])).toBe(true)
  })

  it('a tap right after an action is a change of its own when the action changed several numbers', () => {
    const game = begun(4)
    const tapped = change(together(game, everyoneLoses(game.table, 0, 2), AT), { ...life(3, -1), at: AT + 200 } as Entry)
    expect(lives(undo(tapped))).toEqual([38, 38, 38, 38])
  })
})
