import type { Direction } from '../../core/timeline'
import type { LastTable } from '../../db/running-game'
import { placesFor } from './table-layout'

/**
 * The table on the start screen before the game starts: who sits where with which deck, and who goes first. Plain functions that
 * return a new setup. Seats run clockwise, which is also the order of the turns.
 */

export interface Seat {
  /** Ids from the group's database; null while the seat is empty. */
  player: string | null
  deck: string | null
  /** Still seated from the last game. */
  again: boolean
}

export interface Setup {
  startingLife: number
  planechase: boolean
  /** A seat, or null while nobody was chosen. */
  first: number | null
  direction: Direction
  seats: Seat[]
}

export const STARTING_LIFE = 40
/** The table is built for these so far (step 5f adds the others). */
export const COUNTS = [3, 4]

const emptySeat = (): Seat => ({ player: null, deck: null, again: false })

export const fresh = (count = 4): Setup => ({
  startingLife: STARTING_LIFE, planechase: false, first: null, direction: 'clockwise', seats: Array.from({ length: count }, emptySeat),
})

/** The table of the last game, with whoever or whatever is gone left out. */
export function fromLast(last: LastTable, players: string[], decks: string[]): Setup {
  const seats = last.seats.map(({ player, deck }): Seat => {
    if (!players.includes(player)) return emptySeat()
    return { player, deck: decks.includes(deck) ? deck : null, again: decks.includes(deck) }
  })
  return { ...fresh(seats.length), startingLife: last.startingLife, planechase: last.planechase, seats }
}

export const isEmpty = (setup: Setup): boolean => setup.seats.every(seat => seat.player === null)

/** Every seat needs a player and a deck, because a saved game is final. */
export const isReady = (setup: Setup): boolean => setup.seats.every(seat => seat.player !== null && seat.deck !== null)

/** Every seat has a player and a deck, so it is a table that can start. Otherwise null. */
export function lastOf(setup: Setup): LastTable | null {
  if (!isReady(setup)) return null
  return {
    seats: setup.seats.map(seat => ({ player: seat.player!, deck: seat.deck! })),
    startingLife: setup.startingLife,
    planechase: setup.planechase,
  }
}

/**
 * Another number of players. Everyone keeps their place at the table; only those whose place disappears move to a free seat,
 * and whoever doesn't fit is left out.
 */
export function resize(setup: Setup, count: number): Setup {
  const key = ({ side, row }: { side: string; row: number }) => `${side}${row}`
  const before = placesFor(setup.seats.length).map(key)
  const moving: (Seat | null)[] = [...setup.seats]
  const kept = placesFor(count).map(place => {
    const at = before.indexOf(key(place))
    const seat = at < 0 ? null : moving[at]
    if (!seat?.player) return null
    moving[at] = null
    return seat
  })
  const rest = moving.filter((seat): seat is Seat => seat?.player != null)
  const seats = kept.map(seat => seat ?? rest.shift() ?? emptySeat())
  const first = setup.first === null ? -1 : seats.indexOf(setup.seats[setup.first])
  return { ...setup, seats, first: first < 0 ? null : first }
}

export function swap(setup: Setup, a: number, b: number): Setup {
  const seats = [...setup.seats]
  ;[seats[a], seats[b]] = [seats[b], seats[a]]
  const first = setup.first === a ? b : setup.first === b ? a : setup.first
  return { ...setup, seats, first }
}

/** Puts this player on the seat. Someone who sits elsewhere trades places with it. */
export function seatPlayer(setup: Setup, index: number, player: string): Setup {
  const at = setup.seats.findIndex(seat => seat.player === player)
  if (at === index) return setup
  if (at >= 0) return swap(setup, index, at)
  return replace(setup, index, { player, deck: null, again: false })
}

export const seatDeck = (setup: Setup, index: number, deck: string): Setup =>
  replace(setup, index, { ...setup.seats[index], deck, again: false })

export function clearSeat(setup: Setup, index: number): Setup {
  return { ...replace(setup, index, emptySeat()), first: setup.first === index ? null : setup.first }
}

/** The same seat again turns it off. */
export const setFirst = (setup: Setup, index: number | null): Setup => ({ ...setup, first: setup.first === index ? null : index })

export const reverse = (setup: Setup): Setup => ({ ...setup, direction: setup.direction === 'clockwise' ? 'counterclockwise' : 'clockwise' })

/** The deck is already in use at another seat. */
export const playedAt = (setup: Setup, index: number, deck: string): number | null => {
  const at = setup.seats.findIndex((seat, i) => i !== index && seat.deck === deck)
  return at < 0 ? null : at
}

function replace(setup: Setup, index: number, seat: Seat): Setup {
  return { ...setup, seats: setup.seats.map((other, i) => (i === index ? seat : other)) }
}

/** How many turns after the first player someone plays: 0 is first. */
export function turnPosition(index: number, first: number, direction: Direction, count: number): number {
  const step = direction === 'clockwise' ? 1 : -1
  return ((((index - first) * step) % count) + count) % count
}

export const ordinal = (n: number): string => `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n] ?? 'th'}`

/** What is open on top of the start screen. The three that need a seat are about that seat. */
export type Sheet =
  | { kind: 'life' }
  | { kind: 'player' | 'seat' | 'deck' | 'new-player' | 'new-deck'; seat: number }
