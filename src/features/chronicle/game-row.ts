import type { TableSeat } from '../../core/nights'

/** Words for a game's row in Games. See "List of games" in docs/chronicle-design.md and mockups/games-tab.js (Games A). */

/** The seats by side, in the order the sides first sat: one seat each, two each in Two-Headed Giant; the archenemy before the team. */
export function sidesOf(table: TableSeat[]): TableSeat[][] {
  const sides = new Map<number, TableSeat[]>()
  for (const seat of table) sides.set(seat.side, [...(sides.get(seat.side) ?? []), seat])
  return [...sides.values()].sort((a, b) => a.length - b.length)
}

/** "40 min", "1 h 14". */
export const lengthOf = (minutes: number): string =>
  minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`

/** "1 game", "4 players". */
export const countOf = (count: number, one: string): string => `${count} ${one}${count === 1 ? '' : 's'}`
