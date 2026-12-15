import type { Fields } from './values'

/** Players, decks and games as the app keeps them. The tables are in docs/data-and-sync.md. */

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
  /** Letters of "WUBRG" in that order; empty for colourless. */
  colors: string
  /** The deck's style; null as long as nobody entered one. */
  mix: ArchetypeMix | null
  /** Who painted the commander's picture. */
  artist: string
  /** Link to the list on Moxfield, Archidekt or similar; empty if there is none. */
  deckUrl: string
  deletedAt: number | null
  /** This is the same deck as the one with this id, whose games and standings it joins. */
  mergedInto: string | null
}

export const GAME_TYPES = ['free-for-all', 'duel', 'two-headed-giant'] as const
export const DIRECTIONS = ['clockwise', 'counterclockwise'] as const
export const WINNING_MOVE_TYPES = [
  'combat-damage', 'commander-damage', 'other-damage', 'poison', 'combo', 'empty-library', 'card-says-win', 'gave-up', 'other',
] as const

export interface Seat {
  player: string | null
  deck: string | null
  /** Teammates have the same one, otherwise every seat has its own. */
  side: number
}

/** Changes as one unit, because its parts refer to each other. */
export interface GameResult {
  type: (typeof GAME_TYPES)[number]
  /** 2 to 8; clockwise in a live game. */
  seats: Seat[]
  /** Sides, lowest first. One won, several drew, none: nobody knows. */
  winners: number[]
  /** Index in `seats`. */
  firstSeat: number | null
  direction: (typeof DIRECTIONS)[number] | null
}

/** A finished game. One that was added afterwards has only a result, `playedAt` and perhaps a note; the rest is empty. */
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
  /** What happened, in order. Its entries are settled in step 5 of PLAN.md, with the table that writes them. */
  timeline: Fields[] | null
  deletedAt: number | null
}
