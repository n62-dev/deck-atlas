import { describe, expect, it } from 'vitest'
import { begin, change, isChoosingSecond, resume, turnsOf, undo, type Running } from './running'
import { bonusesLeft, COMMANDER_DAMAGE_LIMIT, isActive, isAsking, limitsReached, setupOf, shownLife, startTable, worstDamage } from './table'
import type { Entry } from './timeline'

type Change = Entry extends infer E ? (E extends Entry ? Omit<E, 'at'> : never) : never

/** A game of four, one of them with a partner. Every change gets the next second as its time. */
function game(commanders = [1, 1, 2, 1]): { running: Running; do: (...changes: Change[]) => Running } {
  const holder = { running: begin({ startingLife: 40, commanders }), do: (..._: Change[]) => holder.running }
  holder.do = (...changes) => {
    for (const next of changes) holder.running = change(holder.running, { ...next, at: holder.running.timeline.length } as Entry)
    return holder.running
  }
  return holder
}
const north = { direction: 'clockwise' as const }

describe('life', () => {
  it('adds up, and stops at 0 for what players take away', () => {
    const g = game()
    g.do({ kind: 'life', seat: 0, delta: -5 }, { kind: 'life', seat: 0, delta: 2 })
    expect(g.running.table.seats[0].life).toBe(37)

    g.do({ kind: 'life', seat: 0, delta: -100 })
    expect(g.running.table.seats[0].life).toBe(0)
    expect(g.running.timeline.at(-1)).toMatchObject({ delta: -37 })

    const before = g.running.timeline.length
    g.do({ kind: 'life', seat: 0, delta: -1 })
    expect(g.running.timeline).toHaveLength(before)
  })

  it('has no entry for a change that does nothing, or for a seat that is not there', () => {
    const g = game()
    expect(g.do({ kind: 'life', seat: 0, delta: 0 }, { kind: 'life', seat: 4, delta: 1 }, { kind: 'poison', seat: 0, delta: -1 }).timeline).toEqual([])
  })

  it('does not grow past 9999', () => {
    const g = game()
    g.do({ kind: 'life', seat: 1, delta: 9999 })
    expect(g.running.table.seats[1].life).toBe(9999)
  })
})

describe('commander damage', () => {
  it('lowers life by the same amount, and a correction gives it back', () => {
    const g = game()
    g.do({ kind: 'commander-damage', seat: 1, from: 0, commander: 0, delta: 7 })
    expect(g.running.table.seats[1]).toMatchObject({ life: 33 })
    g.do({ kind: 'commander-damage', seat: 1, from: 0, commander: 0, delta: -3 })
    expect(g.running.table.seats[1]).toMatchObject({ life: 36 })
  })

  it('remembers what was taken beyond 0, so a correction gives back the right amount', () => {
    const g = game()
    g.do({ kind: 'life', seat: 1, delta: -37 }, { kind: 'commander-damage', seat: 1, from: 0, commander: 0, delta: 5 })
    expect(shownLife(g.running.table.seats[1])).toBe(0)
    expect(g.running.table.seats[1].life).toBe(-2)

    g.do({ kind: 'commander-damage', seat: 1, from: 0, commander: 0, delta: -2 })
    expect(g.running.table.seats[1].life).toBe(0)
    g.do({ kind: 'commander-damage', seat: 1, from: 0, commander: 0, delta: -3 })
    expect(g.running.table.seats[1].life).toBe(3)
  })

  it('counts life that is gained from 0, also in quick taps', () => {
    const g = game()
    g.do({ kind: 'life', seat: 1, delta: -35 }, { kind: 'commander-damage', seat: 1, from: 0, commander: 0, delta: 8 })
    expect(g.do({ kind: 'life', seat: 1, delta: -1 }).timeline).toHaveLength(2)
    expect(g.do({ kind: 'life', seat: 1, delta: 1 }).table.seats[1].life).toBe(1)
    expect(g.do({ kind: 'life', seat: 1, delta: 1 }).table.seats[1].life).toBe(2)
    expect(resume(g.running.setup, g.running.timeline)).toEqual(g.running)
    g.running = undo(g.running)
    expect(g.running.table.seats[1].life).toBe(-3)
  })

  it('counts each commander on its own, and not from oneself', () => {
    const g = game()
    g.do(
      { kind: 'commander-damage', seat: 0, from: 2, commander: 0, delta: 15 },
      { kind: 'commander-damage', seat: 0, from: 2, commander: 1, delta: 15 },
      { kind: 'commander-damage', seat: 0, from: 0, commander: 0, delta: 5 },
      { kind: 'commander-damage', seat: 0, from: 1, commander: 1, delta: 5 },
    )
    const seat = g.running.table.seats[0]
    expect(seat.life).toBe(10)
    expect(worstDamage(seat)).toBe(15)
    expect(limitsReached(seat)).toEqual([])
  })

  it('does not go below 0 for one commander', () => {
    const g = game()
    g.do({ kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: 4 }, { kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: -10 })
    expect(g.running.table.seats[0]).toMatchObject({ life: 40 })
    expect(g.running.timeline.at(-1)).toMatchObject({ delta: -4 })
  })
})

describe('poison and tax', () => {
  it('count up from 0 and never below', () => {
    const g = game()
    g.do({ kind: 'poison', seat: 3, delta: 3 }, { kind: 'poison', seat: 3, delta: -5 })
    expect(g.running.table.seats[3].poison).toBe(0)
    g.do({ kind: 'commander-tax', seat: 2, commander: 1, delta: 2 }, { kind: 'commander-tax', seat: 2, commander: 1, delta: 2 })
    expect(g.running.table.seats[2].tax).toEqual([0, 4])
  })

  it('refuse a second commander that is not there', () => {
    expect(game().do({ kind: 'commander-tax', seat: 0, commander: 1, delta: 2 }).timeline).toEqual([])
  })
})

describe('turns', () => {
  it('start with whoever goes first, and pass in the direction, up a turn each time it comes round', () => {
    const g = game()
    g.do({ kind: 'next-turn' })
    expect(g.running.table.active).toBeNull()

    g.do({ kind: 'first', seat: 2, ...north })
    expect(g.running.table).toMatchObject({ active: 2, turn: 1 })
    const seen = []
    for (let i = 0; i < 5; i++) {
      g.do({ kind: 'next-turn' })
      seen.push([g.running.table.active, g.running.table.turn])
    }
    expect(seen).toEqual([[3, 1], [0, 1], [1, 1], [2, 2], [3, 2]])
  })

  it('go the other way round', () => {
    const g = game()
    g.do({ kind: 'first', seat: 1, direction: 'counterclockwise' })
    const seen = []
    for (let i = 0; i < 5; i++) {
      g.do({ kind: 'next-turn' })
      seen.push([g.running.table.active, g.running.table.turn])
    }
    expect(seen).toEqual([[0, 1], [3, 1], [2, 1], [1, 2], [0, 2]])
  })

  it('skip whoever is out, also when it is the one who started', () => {
    const g = game()
    g.do({ kind: 'first', seat: 0, ...north }, { kind: 'knock-out', seat: 1, how: 'other' }, { kind: 'knock-out', seat: 0, how: 'gave-up' })
    const seen = []
    for (let i = 0; i < 4; i++) {
      g.do({ kind: 'next-turn' })
      seen.push([g.running.table.active, g.running.table.turn])
    }
    expect(seen).toEqual([[3, 1], [2, 2], [3, 2], [2, 3]])
  })

  it('pass when the one whose turn it is goes out, and come back with undo', () => {
    const g = game()
    g.do({ kind: 'first', seat: 0, ...north }, { kind: 'next-turn' }, { kind: 'knock-out', seat: 1, how: 'gave-up' })
    expect(g.running.table).toMatchObject({ active: 2, turn: 1 })
    expect(undo(g.running).table).toMatchObject({ active: 1, turn: 1 })
    g.do({ kind: 'next-turn' }, { kind: 'knock-out', seat: 3, how: 'life' })
    expect(g.running.table).toMatchObject({ active: 0, turn: 2 })
    expect(g.running.table.seats[3].out?.turn).toBe(1)
  })

  it('stay with the last one who is in', () => {
    const g = game([1, 1])
    g.do({ kind: 'first', seat: 0, ...north }, { kind: 'knock-out', seat: 1, how: 'life' }, { kind: 'next-turn' })
    expect(g.running.table).toMatchObject({ active: 0, turn: 2 })
  })

  it('do not pass when everyone is out', () => {
    const g = game([1, 1])
    g.do({ kind: 'first', seat: 0, ...north }, { kind: 'knock-out', seat: 0, how: 'life' }, { kind: 'knock-out', seat: 1, how: 'life' }, { kind: 'next-turn' })
    expect(g.running.timeline.at(-1)).toMatchObject({ kind: 'knock-out' })
  })
})

describe('knock-outs', () => {
  it('ask at each limit, and give the limit as the reason', () => {
    const g = game()
    g.do({ kind: 'life', seat: 0, delta: -39 }, { kind: 'poison', seat: 1, delta: 9 }, { kind: 'commander-damage', seat: 3, from: 0, commander: 0, delta: 20 })
    expect(g.running.table.seats.map(isAsking)).toEqual([false, false, false, false])

    g.do({ kind: 'life', seat: 0, delta: -1 }, { kind: 'poison', seat: 1, delta: 1 }, { kind: 'commander-damage', seat: 3, from: 0, commander: 0, delta: 1 })
    expect(g.running.table.seats.map(isAsking)).toEqual([true, true, false, true])
    expect(limitsReached(g.running.table.seats[3])).toEqual(['commander-damage'])
    expect(worstDamage(g.running.table.seats[3])).toBe(COMMANDER_DAMAGE_LIMIT)
  })

  it('keep the turn and the reason, and are asked no more', () => {
    const g = game()
    g.do({ kind: 'first', seat: 0, ...north }, { kind: 'next-turn' }, { kind: 'knock-out', seat: 0, how: 'gave-up' })
    expect(g.running.table.seats[0].out).toEqual({ turn: 1, how: 'gave-up' })
    g.do({ kind: 'knock-out', seat: 0, how: 'other' })
    expect(g.running.table.seats[0].out?.how).toBe('gave-up')
    g.do({ kind: 'life', seat: 0, delta: -40 })
    expect(isAsking(g.running.table.seats[0])).toBe(false)
  })

  it('stay quiet after "Still in" until it gets worse', () => {
    const g = game()
    g.do({ kind: 'life', seat: 0, delta: -40 }, { kind: 'still-in', seat: 0 })
    expect(isAsking(g.running.table.seats[0])).toBe(false)

    g.do({ kind: 'poison', seat: 0, delta: 3 }, { kind: 'life', seat: 0, delta: -1 })
    expect(isAsking(g.running.table.seats[0])).toBe(false)

    g.do({ kind: 'poison', seat: 0, delta: 7 })
    expect(isAsking(g.running.table.seats[0])).toBe(true)
  })

  it('ask again when what was ignored gets worse through commander damage', () => {
    const g = game()
    g.do({ kind: 'life', seat: 0, delta: -35 }, { kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: 5 })
    expect(isAsking(g.running.table.seats[0])).toBe(true)
    g.do({ kind: 'still-in', seat: 0 }, { kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: 1 })
    expect(isAsking(g.running.table.seats[0])).toBe(true)
  })

  it('ask again after a recovery', () => {
    const g = game()
    g.do({ kind: 'life', seat: 0, delta: -40 }, { kind: 'still-in', seat: 0 }, { kind: 'life', seat: 0, delta: 5 })
    g.do({ kind: 'life', seat: 0, delta: -5 })
    expect(isAsking(g.running.table.seats[0])).toBe(true)
  })

  it('have no "Still in" when nobody asked', () => {
    expect(game().do({ kind: 'still-in', seat: 0 }).timeline).toEqual([])
  })

  it('can come back in, without being asked again at once', () => {
    const g = game()
    g.do({ kind: 'life', seat: 1, delta: -40 }, { kind: 'knock-out', seat: 1, how: 'life' }, { kind: 'back-in', seat: 1 })
    expect(g.running.table.seats[1].out).toBeNull()
    expect(isAsking(g.running.table.seats[1])).toBe(false)
    g.do({ kind: 'back-in', seat: 1 })
    expect(g.running.timeline.at(-1)).toMatchObject({ kind: 'back-in' })
    expect(g.running.timeline).toHaveLength(3)
  })
})

describe('undo', () => {
  /** Every kind of entry, with a knock-out and a recovery in between. */
  const evening: Change[] = [
    { kind: 'first', seat: 1, ...north },
    { kind: 'life', seat: 0, delta: -12 },
    { kind: 'commander-damage', seat: 2, from: 0, commander: 0, delta: 8 },
    { kind: 'commander-tax', seat: 1, commander: 0, delta: 2 },
    { kind: 'next-turn' },
    { kind: 'poison', seat: 3, delta: 10 },
    { kind: 'still-in', seat: 3 },
    { kind: 'life', seat: 3, delta: -40 },
    { kind: 'knock-out', seat: 3, how: 'life' },
    { kind: 'next-turn' },
    { kind: 'next-turn' },
    { kind: 'back-in', seat: 3 },
    { kind: 'commander-damage', seat: 2, from: 0, commander: 0, delta: -5 },
    { kind: 'counter', seat: 0, counter: 'energy', delta: 3 },
    { kind: 'marker', marker: 'monarch', seat: 2 },
    { kind: 'ascend', seat: 1, on: true },
    { kind: 'day-night', to: 'day' },
    { kind: 'next-turn' },
  ]

  it('takes back one entry at a time, all the way to the start', () => {
    const g = game()
    const states = [g.running.table]
    for (const next of evening) states.push(g.do(next).table)
    expect(g.running.timeline).toHaveLength(evening.length)

    for (let i = evening.length - 1; i >= 0; i--) {
      g.running = undo(g.running)
      expect(g.running.table).toEqual(states[i])
      expect(g.running.timeline).toHaveLength(i)
    }
    expect(undo(g.running)).toBe(g.running)
  })

  it('works without a limit', () => {
    const g = game()
    for (let i = 0; i < 400; i++) g.do({ kind: 'life', seat: i % 4, delta: i % 2 ? 1 : -1 })
    for (let i = 0; i < 400; i++) g.running = undo(g.running)
    expect(g.running.table).toEqual(begin(g.running.setup).table)
  })

  it('gives the same table again from the entries alone, as after a reload', () => {
    const g = game()
    g.do(...evening)
    const reloaded = resume(g.running.setup, JSON.parse(JSON.stringify(g.running.timeline)))
    expect(reloaded).toEqual(g.running)
    expect(undo(reloaded).table).toEqual(undo(g.running).table)
  })

  it('takes back a knock-out together with its effect on the turn', () => {
    const g = game()
    g.do({ kind: 'first', seat: 0, ...north }, { kind: 'knock-out', seat: 1, how: 'other' }, { kind: 'next-turn' })
    expect(g.running.table.active).toBe(2)
    g.running = undo(undo(g.running))
    g.do({ kind: 'next-turn' })
    expect(g.running.table.active).toBe(1)
  })
})

describe('resume', () => {
  it('leaves out entries that do not fit', () => {
    const at = 0
    const running = resume({ startingLife: 40, commanders: [1, 1] }, [
      { at, kind: 'life', seat: 0, delta: -100 },
      { at, kind: 'life', seat: 5, delta: -1 },
      { at, kind: 'life', seat: 0, delta: -1 },
    ])
    expect(running.timeline).toEqual([{ at, kind: 'life', seat: 0, delta: -40 }])
  })
})

describe('setupOf', () => {
  it('replays a finished game without asking how many commanders the decks have now', () => {
    const g = game()
    g.do(
      { kind: 'commander-damage', seat: 0, from: 2, commander: 1, delta: 21 }, { kind: 'commander-tax', seat: 2, commander: 1, delta: 2 },
      { kind: 'life', seat: 3, delta: -4 },
    )
    const { timeline, table } = g.running
    expect(resume(setupOf(40, 4, timeline), timeline).table).toEqual(table)
    expect(setupOf(40, 4, []).commanders).toEqual([1, 1, 1, 1])
  })
})

describe('aids for the table', () => {
  it('count counters up from 0 and never below, each on its own', () => {
    const g = game()
    g.do({ kind: 'counter', seat: 0, counter: 'energy', delta: 4 }, { kind: 'counter', seat: 0, counter: 'rad', delta: 1 }, { kind: 'counter', seat: 1, counter: 'energy', delta: -1 })
    expect(g.running.table.seats.map(seat => seat.counters)).toEqual([
      { energy: 4, experience: 0, treasure: 0, rad: 1 }, { energy: 0, experience: 0, treasure: 0, rad: 0 },
      { energy: 0, experience: 0, treasure: 0, rad: 0 }, { energy: 0, experience: 0, treasure: 0, rad: 0 },
    ])
    g.do({ kind: 'counter', seat: 0, counter: 'energy', delta: -9 })
    expect(g.running.timeline.at(-1)).toMatchObject({ delta: -4 })
    expect(g.running.table.seats[0].counters.energy).toBe(0)
  })

  it('give the monarch and the initiative to one player at a time, and take them away', () => {
    const g = game()
    g.do({ kind: 'marker', marker: 'monarch', seat: 1 }, { kind: 'marker', marker: 'initiative', seat: 1 }, { kind: 'marker', marker: 'monarch', seat: 3 })
    expect(g.running.table.markers).toEqual({ monarch: 3, initiative: 1 })
    g.do({ kind: 'marker', marker: 'monarch', seat: null })
    expect(g.running.table.markers).toEqual({ monarch: null, initiative: 1 })
    // Nothing changes, so there is no entry; and a seat that isn't there can't have it.
    const length = g.running.timeline.length
    g.do({ kind: 'marker', marker: 'monarch', seat: null }, { kind: 'marker', marker: 'initiative', seat: 1 }, { kind: 'marker', marker: 'monarch', seat: 4 })
    expect(g.running.timeline).toHaveLength(length)
  })

  it('switch ascend per player, and day and night for everyone', () => {
    const g = game()
    g.do({ kind: 'ascend', seat: 2, on: true }, { kind: 'day-night', to: 'day' }, { kind: 'day-night', to: 'night' })
    expect(g.running.table.seats.map(seat => seat.ascend)).toEqual([false, false, true, false])
    expect(g.running.table.sky).toBe('night')
    g.do({ kind: 'ascend', seat: 2, on: true }, { kind: 'day-night', to: 'night' }, { kind: 'day-night', to: null }, { kind: 'ascend', seat: 2, on: false })
    expect(g.running.table.sky).toBeNull()
    expect(g.running.table.seats[2].ascend).toBe(false)
    expect(g.running.timeline.map(entry => entry.kind)).toEqual(['ascend', 'day-night', 'day-night', 'day-night', 'ascend'])
  })

  it('are taken back by undo and come back after a reload', () => {
    const g = game()
    g.do({ kind: 'counter', seat: 1, counter: 'treasure', delta: 2 }, { kind: 'marker', marker: 'initiative', seat: 0 }, { kind: 'day-night', to: 'night' })
    expect(resume(g.running.setup, g.running.timeline)).toEqual(g.running)
    const [one, two, three] = [undo(g.running), undo(undo(g.running)), undo(undo(undo(g.running)))]
    expect(one.table.sky).toBeNull()
    expect(two.table.markers.initiative).toBeNull()
    expect(three.table.seats[1].counters.treasure).toBe(0)
  })
})

describe('quick taps', () => {
  /** Taps with their own times, in milliseconds. */
  const tap = (seat: number, delta: number, at: number): Entry => ({ at, kind: 'life', seat, delta })

  it('become one change when they follow each other on the same side of the same life total', () => {
    let running = begin({ startingLife: 40, commanders: [1, 1] })
    for (const entry of [tap(0, -1, 0), tap(0, -1, 700), tap(0, -5, 1500), tap(0, -1, 3500), tap(1, -1, 3600), tap(1, 1, 3700)]) {
      running = change(running, entry)
    }
    expect(running.timeline.map(entry => [entry.kind === 'life' && entry.seat, entry.kind === 'life' && entry.delta])).toEqual([[0, -7], [0, -1], [1, -1], [1, 1]])
    expect(running.table.seats.map(seat => seat.life)).toEqual([32, 40])
    expect(undo(undo(undo(running))).table.seats[0].life).toBe(33)
    expect(resume(running.setup, running.timeline)).toEqual(running)
  })

  it('also count for poison, commander damage, tax and counters, each of its own', () => {
    let running = begin({ startingLife: 40, commanders: [1, 2] })
    const taps: Entry[] = [
      { at: 0, kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: 1 },
      { at: 100, kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: 1 },
      { at: 200, kind: 'commander-damage', seat: 0, from: 1, commander: 1, delta: 1 },
      { at: 300, kind: 'poison', seat: 0, delta: 1 }, { at: 400, kind: 'poison', seat: 0, delta: 1 },
      { at: 500, kind: 'commander-tax', seat: 1, commander: 1, delta: 2 }, { at: 600, kind: 'commander-tax', seat: 1, commander: 1, delta: 2 },
      { at: 700, kind: 'counter', seat: 0, counter: 'energy', delta: 1 }, { at: 800, kind: 'counter', seat: 0, counter: 'energy', delta: 1 },
      { at: 900, kind: 'counter', seat: 0, counter: 'rad', delta: 1 }, { at: 1000, kind: 'counter', seat: 0, counter: 'energy', delta: -1 },
    ]
    for (const entry of taps) running = change(running, entry)
    expect(running.timeline.map(entry => 'delta' in entry && entry.delta)).toEqual([2, 1, 2, 4, 2, 1, -1])
    expect(running.table.seats[0]).toMatchObject({ life: 37, poison: 2 })
  })

  it('stay apart when a pause was long enough', () => {
    let running = begin({ startingLife: 40, commanders: [1, 1] })
    running = change(running, tap(0, -1, 0))
    running = change(running, tap(0, -1, 1800))
    expect(running.timeline).toHaveLength(2)
  })
})

describe('turnsOf', () => {
  it('gives the turn each entry happened in', () => {
    const g = game()
    g.do({ kind: 'first', seat: 0, ...north }, { kind: 'life', seat: 1, delta: -3 }, { kind: 'next-turn' }, { kind: 'next-turn' }, { kind: 'next-turn' },
      { kind: 'next-turn' }, { kind: 'poison', seat: 2, delta: 1 })
    expect(turnsOf(g.running)).toEqual([0, 1, 1, 1, 1, 1, 2])
  })
})

describe('isChoosingSecond', () => {
  const first = (seat: number): Change => ({ kind: 'first', seat, ...north })

  it('is true right after someone was chosen to go first, until the second is chosen or a turn passes', () => {
    const g = game()
    expect(isChoosingSecond(g.running)).toBe(false)
    g.do(first(1))
    expect(isChoosingSecond(g.running)).toBe(true)
    g.do({ kind: 'life', seat: 0, delta: -1 })
    expect(isChoosingSecond(g.running)).toBe(true)
    g.do(first(2))
    expect(isChoosingSecond(g.running)).toBe(true)
    g.do({ kind: 'first', seat: 2, direction: 'counterclockwise' })
    expect(isChoosingSecond(g.running)).toBe(false)
    g.running = undo(g.running)
    expect(isChoosingSecond(g.running)).toBe(true)
  })

  it('ends with the first turn, and is not asked with 2 players', () => {
    const g = game()
    g.do(first(1), { kind: 'next-turn' })
    expect(isChoosingSecond(g.running)).toBe(false)
    const duel = game([1, 1])
    duel.do(first(0))
    expect(isChoosingSecond(duel.running)).toBe(false)
  })
})

describe('turn order balance', () => {
  /** Four players, Anna, Ben, Cleo and Dov in seats 0 to 3. Ben (seat 1) goes first, clockwise: Ben, Cleo, Dov (scry), Anna (mana). */
  function balanced(commanders = [1, 1, 1, 1]) {
    const holder = { running: begin({ startingLife: 40, commanders, turnOrderBalance: true }), do: (..._: Change[]) => holder.running }
    holder.do = (...changes) => {
      for (const next of changes) holder.running = change(holder.running, { ...next, at: holder.running.timeline.length } as Entry)
      return holder.running
    }
    return holder
  }
  const left = (g: ReturnType<typeof balanced>) => [0, 1, 2, 3].map(seat => bonusesLeft(g.running.table, seat))

  it('gives nothing until somebody was chosen to go first, and nothing when the rule is off', () => {
    expect(left(balanced())).toEqual([[], [], [], []])
    const off = game()
    off.do({ kind: 'first', seat: 1, direction: 'clockwise' })
    expect([0, 1, 2, 3].map(seat => bonusesLeft(off.running.table, seat))).toEqual([[], [], [], []])
    expect(off.do({ kind: 'scry', seat: 3 }).timeline).toHaveLength(1)
  })

  it('gives the 3rd player a scry for the first round and the last one a mana, whichever way the turns go', () => {
    const g = balanced()
    g.do({ kind: 'first', seat: 1, direction: 'clockwise' })
    expect(left(g)).toEqual([['mana'], [], [], ['scry']])
    g.do({ kind: 'first', seat: 1, direction: 'counterclockwise' })
    // Ben, Anna, Dov (scry), Cleo (mana).
    expect(left(g)).toEqual([[], [], ['mana'], ['scry']])
  })

  it('takes the scry away when it is used or when the player\'s first turn has ended, and the mana only when it is used', () => {
    const g = balanced()
    g.do({ kind: 'first', seat: 1, direction: 'clockwise' }, { kind: 'next-turn' }, { kind: 'next-turn' })
    expect(left(g)).toEqual([['mana'], [], [], ['scry']]) // Dov's turn: the scry is still there
    g.do({ kind: 'next-turn' }, { kind: 'next-turn' }) // Dov, then Anna, then round 2
    expect(left(g)).toEqual([['mana'], [], [], []])
    expect(g.running.table.turn).toBe(2)

    const used = balanced()
    used.do({ kind: 'first', seat: 1, direction: 'clockwise' }, { kind: 'scry', seat: 3 }, { kind: 'bonus-mana', seat: 0 })
    expect(left(used)).toEqual([[], [], [], []])
    expect(used.running.timeline.map(entry => entry.kind)).toEqual(['first', 'scry', 'bonus-mana'])
  })

  it('records an entry only for whoever has it, and only once', () => {
    const g = balanced()
    g.do({ kind: 'first', seat: 1, direction: 'clockwise' })
    g.do({ kind: 'scry', seat: 0 }, { kind: 'bonus-mana', seat: 2 }, { kind: 'scry', seat: 3 }, { kind: 'scry', seat: 3 }, { kind: 'bonus-mana', seat: 0 }, { kind: 'bonus-mana', seat: 0 })
    expect(g.running.timeline.map(entry => entry.kind)).toEqual(['first', 'scry', 'bonus-mana'])
    expect(undo(g.running).table.used).toEqual({ scry: true, mana: false })
    expect(undo(undo(g.running)).table.used).toEqual({ scry: false, mana: false })
  })

  it('has only the scry with 3 players, and nothing for someone who is out', () => {
    const three = balanced([1, 1, 1])
    three.do({ kind: 'first', seat: 0, direction: 'clockwise' })
    expect([0, 1, 2].map(seat => bonusesLeft(three.running.table, seat))).toEqual([[], [], ['scry']])

    const g = balanced()
    g.do({ kind: 'first', seat: 1, direction: 'clockwise' }, { kind: 'knock-out', seat: 3, how: 'gave-up' })
    expect(left(g)).toEqual([['mana'], [], [], []])
  })

  it('is kept in a finished game, whose setup says whether the rule was on', () => {
    expect(setupOf(40, 4, [], true).turnOrderBalance).toBe(true)
    expect(setupOf(40, 4, []).turnOrderBalance).toBe(false)
  })
})

describe('Two-Headed Giant', () => {
  /** Anna and Dov (seats 0 and 3) against Ben and Cleo (seats 1 and 2), 60 life each team. */
  function giants() {
    const holder = { running: begin({ startingLife: 60, commanders: [1, 1, 1, 1], sides: [0, 1, 1, 0] }), do: (..._: Change[]) => holder.running }
    holder.do = (...changes) => {
      for (const next of changes) holder.running = change(holder.running, { ...next, at: holder.running.timeline.length } as Entry)
      return holder.running
    }
    return holder
  }
  const lives = (g: ReturnType<typeof giants>) => g.running.table.seats.map(seat => seat.life)

  it('shares life and poison within a team, and nothing else', () => {
    const g = giants()
    g.do({ kind: 'life', seat: 0, delta: -5 }, { kind: 'life', seat: 2, delta: 3 }, { kind: 'poison', seat: 3, delta: 4 }, { kind: 'counter', seat: 1, counter: 'energy', delta: 2 }, { kind: 'commander-tax', seat: 0, commander: 0, delta: 2 })
    expect(lives(g)).toEqual([55, 63, 63, 55])
    expect(g.running.table.seats.map(seat => seat.poison)).toEqual([4, 0, 0, 4])
    expect(g.running.table.seats.map(seat => seat.counters.energy)).toEqual([0, 2, 0, 0])
    expect(g.running.table.seats.map(seat => seat.tax[0])).toEqual([2, 0, 0, 0])
  })

  it('takes a change back for the whole team with one undo', () => {
    const g = giants()
    g.do({ kind: 'life', seat: 0, delta: -5 }, { kind: 'poison', seat: 3, delta: 2 })
    const livesOf = (running: Running) => running.table.seats.map(seat => seat.life)
    expect(livesOf(undo(g.running))).toEqual([55, 60, 60, 55])
    expect(undo(g.running).table.seats.map(seat => seat.poison)).toEqual([0, 0, 0, 0])
    expect(livesOf(undo(undo(g.running)))).toEqual([60, 60, 60, 60])
  })

  it('counts commander damage for the player who took it, and takes the life from the team', () => {
    const g = giants()
    g.do({ kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: 7 })
    const { seats } = g.running.table
    expect(seats.map(seat => seat.life)).toEqual([53, 60, 60, 53])
    expect(seats.map(seat => seat.damage[1][0])).toEqual([7, 0, 0, 0])
    // Not from a teammate's commander, who isn't an opponent.
    expect(g.do({ kind: 'commander-damage', seat: 0, from: 3, commander: 0, delta: 2 }).timeline).toHaveLength(1)
    // Correcting it gives the life back to both.
    g.do({ kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: -7 })
    expect(lives(g)).toEqual([60, 60, 60, 60])
  })

  it('asks "Out?" for 15 poison, not 10, on both tiles, and for the commander damage of one player on theirs', () => {
    const g = giants()
    g.do({ kind: 'poison', seat: 1, delta: 10 })
    expect(g.running.table.seats.map(isAsking)).toEqual([false, false, false, false])
    g.do({ kind: 'poison', seat: 1, delta: 5 })
    expect(g.running.table.seats.map(isAsking)).toEqual([false, true, true, false])
    expect(limitsReached(g.running.table.seats[1])).toEqual(['poison'])
    g.do({ kind: 'still-in', seat: 2 })
    expect(g.running.table.seats.map(isAsking)).toEqual([false, false, false, false])

    const hit = giants()
    hit.do({ kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: COMMANDER_DAMAGE_LIMIT })
    // 21 from one commander is lethal for that player; the team still has 39 life.
    expect(hit.running.table.seats.map(isAsking)).toEqual([true, false, false, false])
    expect(lives(hit)).toEqual([39, 60, 60, 39])
  })

  it('takes its turn together: the other team is next, and the turn counts up when it comes back to the team that started', () => {
    const g = giants()
    g.do({ kind: 'first', seat: 2, direction: 'clockwise' })
    expect([0, 1, 2, 3].map(seat => isActive(g.running.table, seat))).toEqual([false, true, true, false])
    expect(isChoosingSecond(g.running)).toBe(false)
    g.do({ kind: 'next-turn' })
    expect([0, 1, 2, 3].map(seat => isActive(g.running.table, seat))).toEqual([true, false, false, true])
    expect([g.running.table.active, g.running.table.turn]).toEqual([0, 1])
    g.do({ kind: 'next-turn' })
    expect([0, 1, 2, 3].map(seat => isActive(g.running.table, seat))).toEqual([false, true, true, false])
    expect(g.running.table.turn).toBe(2)
  })

  it('goes out together, and the turn passes if it was theirs', () => {
    const g = giants()
    g.do({ kind: 'first', seat: 0, direction: 'clockwise' }, { kind: 'knock-out', seat: 3, how: 'gave-up' })
    expect(g.running.table.seats.map(seat => seat.out?.how ?? null)).toEqual(['gave-up', null, null, 'gave-up'])
    expect(isActive(g.running.table, 1)).toBe(true)
    g.do({ kind: 'back-in', seat: 0 })
    expect(g.running.table.seats.map(seat => seat.out)).toEqual([null, null, null, null])
  })

  it('has no direction question and no turn order balance in its entries', () => {
    const g = giants()
    expect(g.do({ kind: 'scry', seat: 2 }).timeline).toEqual([])
  })

  it('is replayed from a finished game with its sides', () => {
    expect(setupOf(60, 4, [], false, [0, 1, 1, 0]).sides).toEqual([0, 1, 1, 0])
    expect(startTable(setupOf(60, 4, [], false, [0, 1, 1, 0])).seats[0].poisonLimit).toBe(15)
    expect(startTable(setupOf(40, 4, [])).seats[0].poisonLimit).toBe(10)
  })
})
