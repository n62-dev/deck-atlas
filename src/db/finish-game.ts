import type { Ending } from '../core/ending'
import type { Running } from '../core/running'
import { recorded } from '../core/timeline'
import type { Database } from './database'
import { create } from './edit'
import type { SeatIds } from './seating'

/** Everything the running game holds when it is over. */
export interface FinishedGame {
  running: Running
  /** One per seat, clockwise. */
  seats: SeatIds[]
  planechase: boolean
  startedAt: number
  ending: Ending
}

/**
 * Saves the game, and it is shared from then on. A game is final once it is saved, apart from its winning move and description, so this
 * is the only time its other fields are written. Free-for-all and Duel: every seat is a side. Returns the game's id.
 */
export function saveGame(db: Database, { running, seats, planechase, startedAt, ending }: FinishedGame): Promise<string> {
  const { table, setup, timeline } = running
  return create(db, 'games', {
    result: {
      type: seats.length === 2 ? 'duel' : 'free-for-all',
      seats: seats.map(({ player, deck }, side) => ({ player, deck, side })),
      winners: ending.winners,
      firstSeat: table.first,
      direction: table.direction,
    },
    playedAt: startedAt,
    note: ending.note.trim(),
    winningMove: ending.move.trim(),
    winningMoveType: ending.moveType,
    endedAt: ending.endedAt,
    turns: ending.turns,
    startingLife: setup.startingLife,
    planechase,
    // Not built yet (step 5f).
    turnOrderBalance: false,
    timeline: recorded(timeline),
  })
}
