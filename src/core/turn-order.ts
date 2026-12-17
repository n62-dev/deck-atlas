import type { Table } from './table'
import type { Direction } from './timeline'

/** Who plays when, and turn order balance, the house rule that makes up for playing later. */

/** How many turns after the first player someone plays: 0 is first. */
export function turnPosition(index: number, first: number, direction: Direction, count: number): number {
  const step = direction === 'clockwise' ? 1 : -1
  return ((((index - first) * step) % count) + count) % count
}

/** "1st", "2nd", "3rd", "4th". */
export const ordinal = (n: number): string => `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n] ?? 'th'}`

interface BonusInfo {
  /** In words, as the start screen, the buttons and the Settings table show it. */
  words: string
  /** The timeline entry that uses it up, or null: it has no button at the table (the malus shows only in Settings). */
  entry: 'scry' | 'bonus-mana' | null
  /** It is there only until the player's first turn ends; otherwise until it is used. */
  firstTurn: boolean
  /** A footnote for the Settings table, or empty. */
  note: string
}

/** What turn order balance can give a seat. A new one is one more entry here; the table and Settings show it from these fields. */
export const BONUSES = {
  malus: {
    words: 'malus',
    entry: null,
    firstTurn: false,
    note: 'Draws 7, plays turn 1, draws the extra card after turn 1 ends. A house rule (in multiplayer Commander nobody skips the first draw).',
  },
  'scry-1': { words: 'scry 1', entry: 'scry', firstTurn: true, note: '' },
  'scry-2': { words: 'scry 2', entry: 'scry', firstTurn: true, note: '' },
  mana: { words: '1 mana', entry: 'bonus-mana', firstTurn: false, note: '' },
} as const satisfies Record<string, BonusInfo>
export type Bonus = keyof typeof BONUSES
export const isBonus = (value: unknown): value is Bonus => typeof value === 'string' && Object.hasOwn(BONUSES, value)

/**
 * What each place in the turn order gets, the first player at 0, one cell per seat; null is nothing. By place and not by seat, because
 * who goes first is often chosen at the table, after the game started.
 */
export type Balance = readonly (Bonus | null)[]

/** For stored data: a cell for each of 2 to `most` seats, each a bonus this version knows or nothing. */
export const isBalance = (value: unknown, most: number): value is Balance =>
  Array.isArray(value) && value.length >= 2 && value.length <= most && value.every(cell => cell === null || isBonus(cell))

/**
 * The rule until 2026-12-16, for games that saved only that turn order balance was on: the 3rd player scried 1, and the last one had the
 * mana from 4 players.
 */
export const OLD_BALANCE = (count: number): Balance =>
  Array.from({ length: count }, (_, position) => (position === 2 ? 'scry-1' : count > 3 && position === count - 1 ? 'mana' : null))

/** What a balance gives at the table, in words: "3rd scry 2 · 4th 1 mana". Without the malus, which shows only in Settings. */
export const balanceWords = (balance: Balance): string =>
  balance.flatMap((bonus, position) => (bonus && BONUSES[bonus].entry ? [`${ordinal(position + 1)} ${BONUSES[bonus].words}`] : [])).join(' · ')

/** What turn order balance gives this player, by their place in the turn order; null until somebody was chosen to go first. */
export function bonusOf(table: Table, seat: number): Bonus | null {
  const { first, direction } = table
  if (first === null || direction === null) return null
  return table.balance[turnPosition(seat, first, direction, table.seats.length)] ?? null
}

/**
 * What turn order balance still gives this player right now, as a button. The scry shows in the first round, until their first turn
 * ends; the mana until it is used. Nothing for whoever is out, and nothing until somebody was chosen to go first.
 */
export function bonusesLeft(table: Table, seat: number): Bonus[] {
  const bonus = bonusOf(table, seat)
  const { first, active, direction } = table
  if (bonus === null || first === null || active === null || direction === null || table.seats[seat].out) return []
  const { entry, firstTurn } = BONUSES[bonus]
  if (entry === null || table.seats[seat].used.includes(entry)) return []
  const count = table.seats.length
  const later = turnPosition(active, first, direction, count) <= turnPosition(seat, first, direction, count)
  return !firstTurn || (table.turn === 1 && later) ? [bonus] : []
}
