import type { Entry } from './timeline'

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
  /** Someone's phone belongs to this player. Until then everyone looks after the player and their decks. */
  usesApp: boolean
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
  deletedAt: number | null
  /** This is the same deck as the one with this id, whose games and standings it joins. */
  mergedInto: string | null
}

export const GAME_TYPES = ['free-for-all', 'duel', 'two-headed-giant'] as const
export type GameType = (typeof GAME_TYPES)[number]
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
  type: GameType
  /** 2 to 8; clockwise in a live game. */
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
  /** What happened, in order; the kinds of entry are in timeline.ts and docs/data-and-sync.md. */
  timeline: Entry[] | null
  deletedAt: number | null
}
