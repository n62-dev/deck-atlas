import { isEnding, type Ending } from '../core/ending'
import { kindOf } from '../core/fields'
import { guessType, isGameType, MODES, oneAgainstRest, PLAYER_COUNTS, type GameType } from '../core/game-types'
import { MAX_SEATS } from '../core/records'
import { isPlanarDeck, type PlanarDeck } from '../core/planar-deck'
import { resume, type Running } from '../core/running'
import { isSchemeDeck, startSchemes, type SchemeDeck } from '../core/scheme-deck'
import { COMMANDER_DAMAGE, type TableSetup } from '../core/table'
import { isEntry } from '../core/timeline'
import { isBalance, OLD_BALANCE } from '../core/turn-order'
import { db, FIRST_GROUP, NO_GROUP } from './database'
import type { SeatIds } from './seating'

/**
 * The game on the table, kept on this phone only so that closing the app loses nothing. It is the setup, who sits where with which deck,
 * and the timeline; the table is worked out from them again (core/table.ts). Names aren't kept: every player and deck is a record
 * (`readNames`). Once the game is over, what the table decided at the end is kept too, so a reload on the end screen loses nothing. The
 * group's database only gets the game on Done. The setup holds the rules the game started with (`setupFor`), so an update of the app
 * doesn't change a game that runs; a game kept by an older version is upgraded (`upgrade`).
 */

/** The first group's keys, as they always were. */
export const RUNNING_GAME_KEY = 'deck-atlas-running-game'
export const LAST_TABLE_KEY = 'deck-atlas-last-table'

/**
 * A group's own key (et-28): another group's has its database's name in it, `deck-atlas-members-<group id>-last-table`, so each group has its own
 * last table, and its own running game, whose seats are ids from its database. `database` is the open group's unless given.
 */
export const keyOf = (key: typeof RUNNING_GAME_KEY | typeof LAST_TABLE_KEY, database = db.name): string =>
  database === NO_GROUP ? key : key.replace(FIRST_GROUP, database)
const VERSION = 4

type StorageReader = Pick<Storage, 'getItem'>
type StorageWriter = Pick<Storage, 'setItem'>
type StorageRemover = Pick<Storage, 'removeItem'>

/** A setup as version 4 keeps it, for a mode that takes this many players. */
function isSetup(value: unknown, type: GameType): value is TableSetup {
  if (typeof value !== 'object' || value === null) return false
  const { startingLife, commanders, sides, bonuses, poisonLimit, commanderDamage, alone, ownPoison, apart, win } = value as Partial<TableSetup>
  if (!Array.isArray(commanders) || !MODES[type].counts.includes(commanders.length) || !commanders.every(count => count === 1 || count === 2)) return false
  return Number.isInteger(startingLife) && startingLife! >= 1 && startingLife! <= 9999
    && (sides === undefined || (Array.isArray(sides) && sides.length === commanders.length && sides.every(side => Number.isInteger(side) && side >= 0 && side < MAX_SEATS)))
    && (bonuses === undefined || (isBalance(bonuses, MAX_SEATS) && bonuses.length === commanders.length))
    && (poisonLimit === undefined || (Number.isInteger(poisonLimit) && poisonLimit >= 1 && poisonLimit <= 99))
    && (commanderDamage === undefined || COMMANDER_DAMAGE.includes(commanderDamage))
    && [alone, ownPoison, apart].every(rule => rule === undefined || typeof rule === 'boolean') && win === MODES[type].win
}

/**
 * A game kept by version 3, before games kept their mode and their rules: the mode from the seats, its poison limit, commander damage
 * per player, and if turn order balance was on, the rule it started with (`OLD_BALANCE`). Anything else stays as it is.
 */
function upgrade(saved: Record<string, unknown>): Record<string, unknown> {
  if (saved.version !== 3 || typeof saved.setup !== 'object' || saved.setup === null) return saved
  const { turnOrderBalance, ...setup } = saved.setup as { commanders?: unknown[]; sides?: unknown[]; turnOrderBalance?: unknown }
  if (turnOrderBalance !== undefined && typeof turnOrderBalance !== 'boolean') return saved
  const count = Array.isArray(setup.commanders) ? setup.commanders.length : 0
  const type = guessType(count, Array.isArray(setup.sides) && new Set(setup.sides).size < setup.sides.length)
  const bonuses = turnOrderBalance === true ? { bonuses: OLD_BALANCE(count) } : {}
  return { ...saved, version: VERSION, type, setup: { ...setup, poisonLimit: MODES[type].poison, commanderDamage: 'player', ...bonuses } }
}

function isSeats(value: unknown, count: number): value is SeatIds[] {
  return Array.isArray(value) && value.length === count && value.every(seat =>
    typeof seat === 'object' && seat !== null
    && kindOf((seat as SeatIds).player) === 'players' && kindOf((seat as SeatIds).deck) === 'decks')
}

export interface SavedGame {
  type: GameType
  running: Running
  /** One per seat, clockwise. */
  seats: SeatIds[]
  planechase: boolean
  /**
   * With Planechase, the planar deck (core/planar-deck.ts). Games kept before it (et-29) have none: they get a new deck when the window opens.
   * Never saved with the finished game.
   */
  planes: PlanarDeck | null
  /** In Archenemy the scheme deck (core/scheme-deck.ts); null in any other game. Never saved with the finished game. */
  schemes: SchemeDeck | null
  /** When the game started. */
  startedAt: number
  /** Set once the game is over; "Back to game" clears it again. */
  ending: Ending | null
}

export function loadRunningGame(storage: StorageReader = localStorage): SavedGame | null {
  try {
    const saved: unknown = JSON.parse(storage.getItem(keyOf(RUNNING_GAME_KEY)) ?? 'null')
    if (typeof saved !== 'object' || saved === null) return null
    const { version, type, setup, seats, planechase, planes, schemes, timeline, startedAt, ending } = upgrade(saved as Record<string, unknown>)
    if (version !== VERSION || !isGameType(type) || !isSetup(setup, type) || !isSeats(seats, setup.commanders.length)) return null
    if (typeof planechase !== 'boolean' || !Array.isArray(timeline) || !timeline.every(isEntry)) return null
    if (!Number.isInteger(startedAt) || !(ending === null || isEnding(ending, seats.length))) return null
    const deck = planechase && isPlanarDeck(planes) ? planes : null
    const plans = oneAgainstRest(type) ? (isSchemeDeck(schemes) ? schemes : startSchemes([])) : null
    return { type, running: resume(setup, timeline), seats, planechase, planes: deck, schemes: plans, startedAt: startedAt as number, ending }
  } catch {
    return null
  }
}

/** The game as it is kept; `at` is when it changed, for its second copy (table-copy.ts). */
export const writtenGame = ({ type, running: { setup, timeline }, seats, planechase, planes, schemes, startedAt, ending }: SavedGame, at: number): string =>
  JSON.stringify({ version: VERSION, type, setup, seats, planechase, planes, schemes, timeline, startedAt, ending, at })

/** When the kept game changed; 0 without a game, or for one kept before games had it. */
export function savedAt(storage: StorageReader = localStorage): number {
  try {
    const at = (JSON.parse(storage.getItem(keyOf(RUNNING_GAME_KEY)) ?? 'null') as { at?: unknown } | null)?.at
    return typeof at === 'number' && Number.isFinite(at) ? at : 0
  } catch {
    return 0
  }
}

export function saveRunningGame(game: SavedGame, storage: StorageWriter = localStorage, at = Date.now()): boolean {
  try {
    storage.setItem(keyOf(RUNNING_GAME_KEY), writtenGame(game, at))
    return true
  } catch {
    return false
  }
}

export function clearRunningGame(storage: StorageRemover = localStorage, database = db.name): void {
  try {
    storage.removeItem(keyOf(RUNNING_GAME_KEY, database))
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
}

/**
 * Calls back when another window of the app on this phone (the installed app and a browser tab share `localStorage`) changed the running
 * game or removed it: saved it, discarded it, or started another. The browser tells only the other windows, never the one that wrote.
 */
export function watchRunningGame(changed: () => void, target: Pick<Window, 'addEventListener' | 'removeEventListener'> = window): () => void {
  const listener = (event: StorageEvent) => {
    if (event.key === keyOf(RUNNING_GAME_KEY) || event.key === null) changed()
  }
  target.addEventListener('storage', listener)
  return () => target.removeEventListener('storage', listener)
}

/** The table of the latest game that started: what "Last table" brings back. Who goes first is open again. */
export interface LastTable {
  seats: SeatIds[]
  type: GameType
  startingLife: number
  planechase: boolean
}

export function loadLastTable(storage: StorageReader = localStorage): LastTable | null {
  try {
    const saved: unknown = JSON.parse(storage.getItem(keyOf(LAST_TABLE_KEY)) ?? 'null')
    if (typeof saved !== 'object' || saved === null) return null
    const { version, seats, type, startingLife, planechase } = saved as Record<string, unknown>
    const count = Array.isArray(seats) ? seats.length : 0
    if (version !== 1 || !PLAYER_COUNTS.includes(count) || !isSeats(seats, count) || typeof planechase !== 'boolean') return null
    if (!Number.isInteger(startingLife) || (startingLife as number) < 1 || (startingLife as number) > 9999) return null
    // Tables kept before there were modes, or of a mode that doesn't take this many any more: a mode without teams that does.
    const known = isGameType(type) && MODES[type].counts.includes(count)
    return { seats, type: known ? type : guessType(count, false), startingLife: startingLife as number, planechase }
  } catch {
    return null
  }
}

export function clearLastTable(storage: StorageRemover = localStorage, database = db.name): void {
  try {
    storage.removeItem(keyOf(LAST_TABLE_KEY, database))
  } catch {
    // As in clearRunningGame.
  }
}

export function saveLastTable(table: LastTable, storage: StorageWriter = localStorage): boolean {
  try {
    storage.setItem(keyOf(LAST_TABLE_KEY), JSON.stringify({ version: 1, ...table }))
    return true
  } catch {
    return false
  }
}
