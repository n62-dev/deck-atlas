import type { SeatState } from './table'
import type { KnockOutHow } from './timeline'

/** What one seat's numbers say: the life to show, the limits that knock a player out, and the question "Out?". `table.ts` passes them on. */

export const POISON_LIMIT = 10
export const COMMANDER_DAMAGE_LIMIT = 21

/** Whether this player's life counts on below 0: they can't lose, or 0 life was answered with "Still in". */
export const countsBelow = (seat: SeatState): boolean => seat.cantLose || seat.answered.includes('life')

/** The life to show. */
export const shownLife = (seat: SeatState): number => (countsBelow(seat) ? seat.life : Math.max(0, seat.life))

/** The most taken from any single commander; 21 of it is lethal. */
export const worstDamage = (seat: SeatState): number => Math.max(0, ...seat.damage.flat())

/**
 * The limits this seat has reached; knocking out for one of them gives it as the reason. The most telling comes first, for "Out": a commander's
 * 21st point that also took the last life is a commander-damage kill, and 0 life alone can be anything.
 */
export function limitsReached(seat: SeatState): KnockOutHow[] {
  return [
    ...(seat.poison >= seat.poisonLimit ? ['poison' as const] : []),
    ...(worstDamage(seat) >= COMMANDER_DAMAGE_LIMIT ? ['commander-damage' as const] : []),
    ...(seat.life <= 0 ? ['life' as const] : []),
  ]
}

/** Whether the table should ask "Out?": a limit is reached that nobody has answered yet, and the player can lose. */
export const isAsking = (seat: SeatState): boolean => !seat.out && !seat.cantLose && limitsReached(seat).some(limit => !seat.answered.includes(limit))

/** "Still in" stands on the tile: a limit was answered with it and is still reached. "Can't lose" says more, so then it doesn't. */
export const isStillIn = (seat: SeatState): boolean => !seat.out && !seat.cantLose && !isAsking(seat) && seat.answered.length > 0

/** The limit the question "Out?" is about, and the reason if the answer is "Out": the first one not answered yet. */
export function askedLimit(seat: SeatState): KnockOutHow | undefined {
  const reached = limitsReached(seat)
  return reached.find(limit => !seat.answered.includes(limit)) ?? reached[0]
}
