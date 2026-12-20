import type { GameType } from './game-types'
import type { CommanderDamage } from './table'
import type { Entry } from './timeline'
import type { Balance } from './turn-order'

/** Players, decks, games and the group's name as the app keeps them. The tables are in docs/data-and-sync.md. */

/** Whole numbers that add up to 100. */
export interface ArchetypeMix {
  aggro: number
  control: number
  combo: number
  midrange: number
}

export interface PlayerRecord {
  id: string
  name: string
  /** Milliseconds since 1970, like every time in a record. */
  createdAt: number
  /**
   * The phones that answered "Who are you?" with this player, one entry for each answer: true while it stands, false once that phone took it
   * back. The player uses the app while one is true; until then everyone looks after the player and their decks. Merged per entry.
   */
  phones: Record<string, boolean>
  /** Set instead of removing the record, so an offline phone can't bring it back. */
  deletedAt: number | null
  /** This is the same person as the player with this id, whose games and standings it joins. */
  mergedInto: string | null
}

export interface DeckRecord {
  id: string
  /** Id of the player it belongs to. */
  player: string
  commander: string
  /** A partner, background or the like; empty for most decks. */
  secondCommander: string
  /** Short name. */
  label: string
  /** Wizards' Commander Brackets, 1 to 5. */
  bracket: number | null
  /** The deck's style; null as long as nobody entered one. */
  mix: ArchetypeMix | null
  /** Link to the list on Moxfield, Archidekt or similar; empty if there is none. */
  deckUrl: string
  /** A few lines about the deck, up to 300 characters, trimmed; empty if there is none (et-40). */
  description: string
  deletedAt: number | null
  /**
   * When it was deleted for good: it can't be restored, and this version wins whole over one that isn't (merge.ts). A deck without games
   * is also wiped then, keeping only its owner. See "Restoring and deleting for good" in docs/data-and-sync.md.
   */
  goneAt: number | null
  /** This is the same deck as the one with this id, whose games and standings it joins. */
  mergedInto: string | null
}

/** The most seats a stored game may have: the old page allowed 8. A table has at most 6 (`MAX_PLAYERS` in game-types.ts). */
export const MAX_SEATS = 8
export const DIRECTIONS = ['clockwise', 'counterclockwise'] as const
export const WINNING_MOVE_TYPES = [
  'combat-damage', 'commander-damage', 'other-damage', 'poison', 'combo', 'empty-library', 'card-says-win', 'gave-up', 'other',
] as const

export interface Seat {
  player: string
  deck: string
  /** Teammates have the same one, otherwise every seat has its own. */
  side: number
}

/** Changes as one unit, because its parts refer to each other. */
export interface GameResult {
  /** The mode, from the list in game-types.ts. */
  type: GameType
  /** 2 to MAX_SEATS; clockwise in a live game. */
  seats: Seat[]
  /** Sides, lowest first. One won, several drew. Never empty: a game without a winner or a draw isn't saved. */
  winners: number[]
  /** Index in `seats`. */
  firstSeat: number | null
  direction: (typeof DIRECTIONS)[number] | null
}

/** A finished game. One from the old page has only a result, `playedAt`, perhaps a note, a winning move and turns; the rest is empty. */
export interface GameRecord {
  id: string
  result: GameResult
  /** When it started. */
  playedAt: number
  note: string
  winningMove: string
  winningMoveType: (typeof WINNING_MOVE_TYPES)[number] | null
  endedAt: number | null
  turns: number | null
  startingLife: number | null
  planechase: boolean | null
  turnOrderBalance: boolean | null
  /**
   * What turn order balance gave each place in the turn order, the first player at 0, as the game was played. Null if it was off, and in
   * games saved before 2026-12-16: those with `turnOrderBalance` played the old rule (`OLD_BALANCE`).
   */
  bonuses: Balance | null
  /** How commander damage counted. Null in games saved before 2026-12-16, which counted it per player. */
  commanderDamage: CommanderDamage | null
  /** What happened, in order; the kinds of entry are in timeline.ts and docs/data-and-sync.md. */
  timeline: Entry[] | null
  deletedAt: number | null
  /** Deleted for good: only the admin's device sets it (members version). */
  goneAt: number | null
}

/** The group's name. There is only one such record, `GROUP_ID`, so two phones that rename the group edit the same one. Everyone may change it (the members version: only the admin's device). */
export interface GroupRecord {
  id: string
  name: string
}
export const GROUP_ID = 'group/this'
