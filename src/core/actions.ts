import { resume, type Running } from './running'
import { sameSide, shownLife, unitOf, type Table } from './table'
import type { Change, Entry } from './timeline'
import { reaches } from './winning'

/**
 * The rarer changes of the player window's Actions (Norman, 2026-12-25). Each is made of ordinary life changes, all written at the same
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

/** The opponents one of whom a card picks at random: still in, in reach, and not on this side. */
export const opponentsOf = (table: Table, seat: number): number[] =>
  table.seats.flatMap((other, i) => (other.out || sameSide(table, i, seat) || !reaches(table, seat, i) ? [] : [i]))

/** Writes them all at one moment. The same game if they change nothing. */
export function together(running: Running, changes: Change[], at: number): Running {
  const next = resume(running.setup, [...running.timeline, ...changes.map(entry => ({ ...entry, at }) as Entry)])
  return next.timeline.length === running.timeline.length ? running : next
}
