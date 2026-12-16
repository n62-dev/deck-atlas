import { isEnding, type Ending } from '../core/ending'
import { kindOf } from '../core/fields'
import { isStartType, type StartType } from '../core/game-types'
import { resume, type Running } from '../core/running'
import type { TableSetup } from '../core/table'
import { isEntry } from '../core/timeline'
import type { SeatIds } from './seating'

/**
 * The game on the table, kept on this phone only so that closing the app loses nothing. It is the setup, who sits where with which deck,
 * and the timeline; the table is worked out from them again (core/table.ts). Names aren't kept: every player and deck is a record
 * (`readNames`). Once the game is over, what the table decided at the end is kept too, so a reload on the end screen loses nothing. The
 * group's database only gets the game on Done.
 */

export const RUNNING_GAME_KEY = 'deck-atlas-running-game'
export const LAST_TABLE_KEY = 'deck-atlas-last-table'
const VERSION = 3

type StorageReader = Pick<Storage, 'getItem'>
type StorageWriter = Pick<Storage, 'setItem'>
type StorageRemover = Pick<Storage, 'removeItem'>

function isSetup(value: unknown): value is TableSetup {
  if (typeof value !== 'object' || value === null) return false
  const { startingLife, commanders, turnOrderBalance, sides } = value as Partial<TableSetup>
  return Number.isInteger(startingLife) && startingLife! >= 1 && startingLife! <= 9999
    && (turnOrderBalance === undefined || typeof turnOrderBalance === 'boolean')
    && (sides === undefined || (Array.isArray(sides) && sides.length === commanders?.length && sides.every(side => Number.isInteger(side) && side >= 0 && side <= 7)))
    && Array.isArray(commanders) && commanders.length >= 2 && commanders.length <= 6
    && commanders.every(count => count === 1 || count === 2)
}

function isSeats(value: unknown, count: number): value is SeatIds[] {
  return Array.isArray(value) && value.length === count && value.every(seat =>
    typeof seat === 'object' && seat !== null
    && kindOf((seat as SeatIds).player) === 'players' && kindOf((seat as SeatIds).deck) === 'decks')
}

export interface SavedGame {
  running: Running
  /** One per seat, clockwise. */
  seats: SeatIds[]
  planechase: boolean
  /** When the game started. */
  startedAt: number
  /** Set once the game is over; "Back to game" clears it again. */
  ending: Ending | null
}

export function loadRunningGame(storage: StorageReader = localStorage): SavedGame | null {
  try {
    const saved: unknown = JSON.parse(storage.getItem(RUNNING_GAME_KEY) ?? 'null')
    if (typeof saved !== 'object' || saved === null) return null
    const { version, setup, seats, planechase, timeline, startedAt, ending } = saved as Record<string, unknown>
    if (version !== VERSION || !isSetup(setup) || !isSeats(seats, setup.commanders.length)) return null
    if (typeof planechase !== 'boolean' || !Array.isArray(timeline) || !timeline.every(isEntry)) return null
    if (!Number.isInteger(startedAt) || !(ending === null || isEnding(ending, seats.length))) return null
    return { running: resume(setup, timeline), seats, planechase, startedAt: startedAt as number, ending }
  } catch {
    return null
  }
}

export function saveRunningGame({ running: { setup, timeline }, seats, planechase, startedAt, ending }: SavedGame, storage: StorageWriter = localStorage): boolean {
  try {
    storage.setItem(RUNNING_GAME_KEY, JSON.stringify({ version: VERSION, setup, seats, planechase, timeline, startedAt, ending }))
    return true
  } catch {
    return false
  }
}

export function clearRunningGame(storage: StorageRemover = localStorage): void {
  try {
    storage.removeItem(RUNNING_GAME_KEY)
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
}

/** The table of the latest game that started: what "Last table" brings back. Who goes first is open again. */
export interface LastTable {
  seats: SeatIds[]
  type: StartType
  startingLife: number
  planechase: boolean
}

export function loadLastTable(storage: StorageReader = localStorage): LastTable | null {
  try {
    const saved: unknown = JSON.parse(storage.getItem(LAST_TABLE_KEY) ?? 'null')
    if (typeof saved !== 'object' || saved === null) return null
    const { version, seats, type, startingLife, planechase } = saved as Record<string, unknown>
    const count = Array.isArray(seats) ? seats.length : 0
    if (version !== 1 || count < 2 || count > 6 || !isSeats(seats, count) || typeof planechase !== 'boolean') return null
    if (!Number.isInteger(startingLife) || (startingLife as number) < 1 || (startingLife as number) > 9999) return null
    // Tables kept before there were types: two seats are a duel.
    return { seats, type: isStartType(type) ? type : count === 2 ? 'duel' : 'free-for-all', startingLife: startingLife as number, planechase }
  } catch {
    return null
  }
}

export function saveLastTable(table: LastTable, storage: StorageWriter = localStorage): boolean {
  try {
    storage.setItem(LAST_TABLE_KEY, JSON.stringify({ version: 1, ...table }))
    return true
  } catch {
    return false
  }
}
