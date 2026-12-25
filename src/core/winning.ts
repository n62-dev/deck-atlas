import { MODES } from './game-types'
import { isAsking } from './seat-limits'
import type { GameResult } from './records'
import type { Table } from './table'

/**
 * Who wins, for each way to win. Free-for-all, Duel and the modes with shared teams: the last side left. `across` (Star): both players
 * across the ring from you are out, and you are still in. `emperor`: the other team's emperor, who sits in the middle of the three, is out.
 */
export type WinRule = 'across' | 'emperor'

type Seated = Pick<Table, 'seats' | 'sides' | 'win'>

const around = (seat: number, by: number, count: number) => (seat + by + count) % count

/** Star: the two enemies of this seat, across the ring; the neighbours are its allies. */
export const enemiesOf = (seat: number, count: number): number[] => [around(seat, 2, count), around(seat, -2, count)]

/** Emperor: the seats whose two neighbours are on their own side. */
export const emperorsOf = (sides: number[]): number[] =>
  sides.flatMap((side, seat) => ([-1, 1].every(by => sides[around(seat, by, sides.length)] === side) ? [seat] : []))

/** Who may go first: one of the emperors, otherwise anyone. */
export const firstChoices = ({ sides, win }: Pick<Table, 'sides' | 'win'>): number[] => (win === 'emperor' ? emperorsOf(sides) : sides.map((_, seat) => seat))

/** The seats whose being out decides the game: the emperors, otherwise everyone. */
const deciding = firstChoices
const stillIn = (table: Seated) => deciding(table).filter(seat => !table.seats[seat].out)

/** Who has won as the table stands, lowest first, whatever is still being asked. Empty while the game goes on, and if nobody is left. */
export function winnersNow(table: Seated): number[] {
  const { seats, sides, win } = table
  const left = stillIn(table)
  if (win === 'across') return left.filter(seat => enemiesOf(seat, seats.length).every(enemy => seats[enemy].out))
  if (!left.length || left.some(seat => sides[seat] !== sides[left[0]])) return []
  // The generals of a winning emperor win too, also those who are out (CR 809.5a).
  return win === 'emperor' ? sides.flatMap((side, seat) => (side === sides[left[0]] ? [seat] : [])) : left
}

/** Somebody has won, or nobody is left who could: no turn is passed on any more. */
export const isDecided = (table: Seated): boolean => winnersNow(table).length > 0 || stillIn(table).length === 0

/** One of those who decide the game is being asked "Out?": they may go out too, so the end waits. */
export const isOpen = (table: Seated): boolean => stillIn(table).some(seat => isAsking(table.seats[seat]))

/** Star: two neighbours reach it with the same knock-out and both win (Norman, 2026-12-25). Anyone else who shares an end draws. */
const shareWin = (win: WinRule | undefined, winners: number[], count: number): boolean =>
  win === 'across' && winners.length === 2 && enemiesOf(winners[0], count).every(enemy => enemy !== winners[1])

/** Winners from more than one side are a draw, unless they share the win; a team that wins is one winner. */
export const isDraw = ({ sides, win }: Pick<Table, 'sides' | 'win'>, winners: number[]): boolean =>
  new Set(winners.map(seat => sides[seat])).size > 1 && !shareWin(win, winners, sides.length)

/** The same for a finished game, whose winners are sides. */
export const isDrawn = ({ type, seats, winners }: Pick<GameResult, 'type' | 'seats' | 'winners'>): boolean =>
  isDraw({ sides: seats.map(seat => seat.side), win: MODES[type]?.win }, seats.flatMap((seat, index) => (winners.includes(seat.side) ? [index] : [])))

/**
 * How far this seat reaches: in Emperor two seats for an emperor and one for a general (CR 809.3a), counted over those still in, as the
 * seats close up; otherwise everyone. The rules close them up from the next turn on, this at once.
 */
export function reaches(table: Seated, from: number, to: number): boolean {
  if (table.win !== 'emperor') return true
  if (table.seats[to].out) return false
  const ring = table.seats.flatMap((seat, index) => (!seat.out || index === from ? [index] : []))
  const apart = Math.abs(ring.indexOf(from) - ring.indexOf(to))
  return Math.min(apart, ring.length - apart) <= (emperorsOf(table.sides).includes(from) ? 2 : 1)
}
