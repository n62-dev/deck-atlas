import type { Ending } from '../core/ending'
import type { GameType } from '../core/game-types'
import type { Running } from '../core/running'
import { recorded } from '../core/timeline'
import type { Database } from './database'
import { create } from './edit'
import type { SeatIds } from './seating'

/** Everything the running game holds when it is over. */
export interface FinishedGame {
  type: GameType
  running: Running
  /** One per seat, clockwise. */
  seats: SeatIds[]
  planechase: boolean
  startedAt: number
  ending: Ending
}

/**
 * Saves the game, and it is shared from then on. A game is final once it is saved, apart from its winning move and description, so this
 * is the only time its other fields are written. Every seat is a side, or teammates share one, and the winners are sides. A game has one
 * winning side or a draw, so it isn't saved without a winner. It keeps the rules it was played with: what turn order balance gave, and
 * how commander damage counted. Returns the game's id.
 */
export function saveGame(db: Database, { type, running, seats, planechase, startedAt, ending }: FinishedGame): Promise<string> {
  if (ending.winners.length === 0) return Promise.reject(new Error('A game without a winner or a draw is not saved.'))
  const { table, setup, timeline } = running
  return create(db, 'games', {
    result: {
      type,
      seats: seats.map(({ player, deck }, seat) => ({ player, deck, side: table.sides[seat] })),
      winners: [...new Set(ending.winners.map(seat => table.sides[seat]))].sort((a, b) => a - b),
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
    turnOrderBalance: setup.bonuses !== undefined,
    bonuses: setup.bonuses ?? null,
    commanderDamage: setup.commanderDamage ?? 'player',
    timeline: recorded(timeline),
  })
}
