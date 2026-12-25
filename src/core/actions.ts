import { resume, type Running } from './running'
import { sameSide, shownLife, unitOf, type Table } from './table'
import { COUNTERS, type Change, type Entry } from './timeline'
import { reaches } from './winning'

/**
 * The rarer changes of the player window's Actions (Norman, 2026-12-25). Each is made of the ordinary changes of life, poison and counters, all written at the same
 * moment, so older versions read them; `changeStart` (running.ts) takes them for one change.
 */

/** One of each who share a life (Two-Headed Giant's team by its lowest seat), still in and in this seat's reach (Emperor). */
const units = (table: Table, seat: number): number[] =>
  table.seats.flatMap((other, i) => (other.out || unitOf(table, i)[0] !== i || !reaches(table, seat, i) ? [] : [i]))

/** What is left after losing half: rounded up first, as most cards say, then rounded down. One if the life is even, none at 0 or below: half of that is nothing to lose. */
export function halvesOf(life: number): number[] {
  return life > 0 ? [...new Set([Math.floor(life / 2), Math.ceil(life / 2)])] : []
}

/** Life becomes this number: the player gains or loses the difference (CR 119.5). */
export function setLife(table: Table, seat: number, life: number): Change[] {
  return [{ kind: 'life', seat, delta: life - shownLife(table.seats[seat]) }]
}

/** With whom this seat can exchange life: a team by its lowest seat. */
export const partnersFor = (table: Table, seat: number): number[] => units(table, seat).filter(other => !unitOf(table, other).includes(seat))

/** Each gets the other's life (CR 701.12c). */
export function exchangeLife(table: Table, a: number, b: number): Change[] {
  const [mine, theirs] = [a, b].map(seat => shownLife(table.seats[seat]))
  return [...setLife(table, a, theirs), ...setLife(table, b, mine)]
}

/** Every player loses this much, this seat too; a team in Two-Headed Giant for each of its players (CR 810.9). */
export const everyoneLoses = (table: Table, seat: number, amount: number): Change[] =>
  units(table, seat).map(other => ({ kind: 'life', seat: other, delta: -amount * unitOf(table, other).length }))

/** What proliferate adds to besides poison: no treasure, which is a token. */
const GROWING = COUNTERS.filter(counter => counter !== 'treasure')
const harmed = (table: Table, seat: number) => table.seats[seat].poison > 0 || table.seats[seat].counters.rad > 0
/** Whom proliferate can choose: whoever has a counter. */
export const withCounters = (table: Table, seat: number): number[] =>
  table.seats.flatMap((other, i) => (!other.out && reaches(table, seat, i) && (other.poison > 0 || GROWING.some(counter => other.counters[counter] > 0)) ? [i] : []))

/** Who is chosen before anyone says otherwise: opponents with poison or rad, and one's own side without them. */
export const usualTargets = (table: Table, seat: number): number[] =>
  withCounters(table, seat).filter(other => harmed(table, other) !== sameSide(table, other, seat))

/** Each of them gets one more of every kind they have (CR 701.34a). Teammates who share poison each have it, so two of them chosen add two (CR 810.10d). */
export const proliferate = (table: Table, chosen: number[]): Change[] =>
  chosen.flatMap(seat => [
    ...(table.seats[seat].poison > 0 ? [{ kind: 'poison', seat, delta: 1 } as const] : []),
    ...GROWING.filter(counter => table.seats[seat].counters[counter] > 0).map(counter => ({ kind: 'counter', seat, counter, delta: 1 }) as const),
  ])

/** The opponents one of whom a card picks at random: still in, in reach, and not on this side. */
export const opponentsOf = (table: Table, seat: number): number[] =>
  table.seats.flatMap((other, i) => (other.out || sameSide(table, i, seat) || !reaches(table, seat, i) ? [] : [i]))

/** Writes them all at one moment. The same game if they change nothing. */
export function together(running: Running, changes: Change[], at: number): Running {
  const next = resume(running.setup, [...running.timeline, ...changes.map(entry => ({ ...entry, at }) as Entry)])
  return next.timeline.length === running.timeline.length ? running : next
}
