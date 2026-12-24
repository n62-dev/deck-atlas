import { describe, expect, it } from 'vitest'
import { endedIn, placesOf, wonBy } from './ending'
import { begin, change, resume, undo, type Running } from './running'
import { isAsking, isStillIn, shownLife, type TableSetup } from './table'
import { isEntry, recorded, type Change } from './timeline'

/** "Can't lose" (Platinum Angel) and "Still in", which lets life count on below 0 (Norman, 2026-12-24). Every change is made 10 seconds after the one before. */
function game(setup: Partial<TableSetup> = {}) {
  const g = {
    running: begin({ startingLife: 40, commanders: [1, 1, 2, 1], ...setup }) as Running,
    do(...changes: Change[]) {
      for (const next of changes) g.running = change(g.running, { ...next, at: 10_000 * (g.running.timeline.length + 1) } as never)
      return g.seat(0)
    },
    seat: (seat: number) => g.running.table.seats[seat],
    lives: () => g.running.table.seats.map(shownLife),
  }
  return g
}
const life = (delta: number, seat = 0): Change => ({ kind: 'life', seat, delta })
const cantLose = (on: boolean, seat = 0): Change => ({ kind: 'cant-lose', seat, on })
const stillIn = (seat = 0): Change => ({ kind: 'still-in', seat })
const damage = (delta: number, seat = 0, from = 1): Change => ({ kind: 'commander-damage', seat, from, commander: 0, delta })
const out = (seat: number, how: 'life' | 'gave-up' = 'gave-up'): Change => ({ kind: 'knock-out', seat, how })
/** The same after a reload. */
const reloads = ({ setup, timeline, table }: Running) => expect(resume(setup, JSON.parse(JSON.stringify(timeline)))).toEqual({ setup, timeline, table })

describe('"Can’t lose"', () => {
  it('is on at any life, and then nothing asks and life counts on below 0', () => {
    const g = game()
    expect(shownLife(g.do(life(-30), cantLose(true)))).toBe(10)
    expect(shownLife(g.do(life(-17)))).toBe(-7)
    expect(shownLife(g.do(life(3)))).toBe(-4)
    g.do({ kind: 'poison', seat: 0, delta: 12 }, damage(25))
    expect(isAsking(g.seat(0))).toBe(false)
    expect(shownLife(g.seat(0))).toBe(-29)
    reloads(g.running)
  })

  it('asks at once when it goes at a limit, also about one answered before, and not above every limit', () => {
    const g = game()
    expect(isAsking(g.do(life(-40), stillIn(), life(-7), cantLose(true)))).toBe(false)
    expect(isStillIn(g.seat(0))).toBe(false)
    expect(isAsking(g.do(cantLose(false)))).toBe(true)
    expect(g.seat(0).life).toBe(-7)
    expect(shownLife(g.do(stillIn()))).toBe(-7)
    expect(isAsking(game().do(life(-30), cantLose(true), cantLose(false)))).toBe(false)
  })

  it('stays until someone turns it off, through turns and a recovery; undo takes it back', () => {
    const g = game()
    g.do({ kind: 'first', seat: 0, direction: 'clockwise' }, cantLose(true), life(-50), life(30), { kind: 'next-turn' }, { kind: 'next-turn' })
    expect(g.seat(0).cantLose).toBe(true)
    expect(g.do(cantLose(true)).cantLose).toBe(true)
    expect(g.running.timeline).toHaveLength(6)
    g.do(life(-20), cantLose(false))
    expect(isAsking(g.seat(0))).toBe(true)
    g.running = undo(g.running)
    expect(isAsking(g.seat(0))).toBe(false)
    expect(shownLife(g.seat(0))).toBe(0)
  })

  it('is not for the others: their life stops at 0 and they are asked', () => {
    const g = game()
    g.do(cantLose(true), life(-60, 1))
    expect(g.seat(1).life).toBe(0)
    expect(isAsking(g.seat(1))).toBe(true)
  })

  it('goes no lower than −9999, and one change stays within what an entry may hold', () => {
    const g = game()
    g.do(cantLose(true), life(-9999), life(-9999), damage(9999), life(-5))
    expect(g.seat(0).life).toBe(-9999 - 9999)
    expect(shownLife(g.do(life(5)))).toBe(-9999 - 9994)
    expect(g.running.timeline.every(isEntry)).toBe(true)
  })

  it('lets the last one in win at once, and a player concede', () => {
    const g = game()
    g.do(cantLose(true), life(-47), out(1), out(2))
    expect(wonBy(g.running)).toBeNull()
    g.do(out(3))
    expect(wonBy(g.running)).toEqual([0])
    expect(game().do(cantLose(true), out(0)).out?.how).toBe('gave-up')
  })
})

describe('"Still in"', () => {
  it('lets life count on below 0 without asking, and goes by itself above 0; back at 0 it asks again', () => {
    const g = game()
    expect(isStillIn(g.do(life(-40)))).toBe(false)
    expect(isStillIn(g.do(stillIn()))).toBe(true)
    expect(shownLife(g.do(life(-7)))).toBe(-7)
    expect(shownLife(g.do(life(3)))).toBe(-4)
    expect(isAsking(g.seat(0))).toBe(false)
    reloads(g.running)
    expect(isStillIn(g.do(life(5)))).toBe(false)
    expect(shownLife(g.do(life(-9)))).toBe(0)
    expect(isAsking(g.seat(0))).toBe(true)
  })

  it('answers each limit on its own', () => {
    const g = game()
    expect(isAsking(g.do({ kind: 'poison', seat: 0, delta: 10 }, stillIn(), { kind: 'poison', seat: 0, delta: 3 }))).toBe(false)
    expect(isAsking(g.do(life(-40)))).toBe(true)
    expect(isAsking(g.do(stillIn()))).toBe(false)
    expect(isAsking(g.do(damage(21)))).toBe(true)
    // Life recovers: only that answer goes.
    expect(isStillIn(g.do(stillIn(), life(30)))).toBe(true)
    expect(isAsking(g.do(life(-30)))).toBe(true)
  })

  it('shows what commander damage took beyond 0, and a correction gives back the right amount', () => {
    const g = game()
    expect(shownLife(g.do(life(-37), damage(7), stillIn()))).toBe(-4)
    expect(shownLife(g.do(life(1), damage(-7)))).toBe(4)
  })

  it('is taken back by undo, which asks again; Back in counts as an answer', () => {
    const g = game()
    g.do(life(-40), stillIn(), life(-4))
    g.running = undo(undo(g.running))
    expect(isAsking(g.seat(0))).toBe(true)
    expect(isStillIn(g.do(out(0, 'life'), { kind: 'back-in', seat: 0 }))).toBe(true)
    expect(shownLife(g.do(life(-3)))).toBe(-3)
  })
})

describe('in Two-Headed Giant', () => {
  const giants = (commanderDamage: 'player' | 'team' = 'player') => game({ startingLife: 60, commanders: [1, 1, 1, 1], sides: [0, 1, 1, 0], poisonLimit: 15, commanderDamage })

  it('"Can’t lose" is the team’s, and either player turns it off', () => {
    const g = giants()
    g.do(cantLose(true, 3), life(-67))
    expect(g.lives()).toEqual([-7, 60, 60, -7])
    expect(g.running.table.seats.map(seat => seat.cantLose)).toEqual([true, false, false, true])
    g.do(cantLose(false))
    expect(g.running.table.seats.map(isAsking)).toEqual([true, false, false, true])
  })

  it('"Still in" at the team’s life is for both; one player’s commander damage is their own question', () => {
    const g = giants()
    g.do(life(-60), stillIn(3))
    expect(g.running.table.seats.map(isStillIn)).toEqual([true, false, false, true])
    const both = giants()
    both.do(damage(21, 0), damage(21, 3), stillIn(0))
    expect(both.running.table.seats.map(isAsking)).toEqual([false, false, false, true])
    expect(both.running.table.seats.map(isStillIn)).toEqual([true, false, false, false])
    const total = giants('team')
    total.do(damage(21, 0), stillIn(3))
    expect(total.running.table.seats.map(isStillIn)).toEqual([true, false, false, true])
  })
})

describe('a finished game, replayed without the aids', () => {
  /** The places, the turn it ended in, and who went out when and how, at the table and replayed. Who won is stored with the game. */
  const told = (running: Running, winners: number[]) => ({ places: placesOf(running, winners), turns: endedIn(running, winners), outs: running.table.seats.map(seat => seat.out) })
  const start: Change = { kind: 'first', seat: 0, direction: 'clockwise' }
  const turn: Change = { kind: 'next-turn' }

  it('tells the same of someone who went to −7, stayed in and won', () => {
    const g = game()
    g.do(start, life(-30), cantLose(true), life(-17), turn, out(1), life(3), turn, damage(4), cantLose(false), stillIn(), out(2), out(3))
    expect(shownLife(g.seat(0))).toBe(-8)
    expect(wonBy(g.running)).toEqual([0])
    const replayed = resume(g.running.setup, recorded(g.running.timeline))
    expect(replayed.timeline.some(({ kind }) => kind === 'cant-lose' || kind === 'still-in')).toBe(false)
    expect(told(replayed, [0])).toEqual(told(g.running, [0]))
  })

  it('tells the same of someone who went out turns later at −4', () => {
    const g = game()
    g.do(start, life(-40, 1), stillIn(1), life(-4, 1), turn, turn, out(3), turn, turn, out(1, 'life'), life(-40, 2), out(2, 'life'))
    expect(g.seat(1)).toMatchObject({ life: -4, out: { turn: 2, how: 'life' } })
    expect(wonBy(g.running)).toEqual([0])
    expect(told(resume(g.running.setup, recorded(g.running.timeline)), [0])).toEqual(told(g.running, [0]))
    expect(told(g.running, [0]).places.map(({ seat }) => seat)).toEqual([0, 2, 1, 3])
  })
})
