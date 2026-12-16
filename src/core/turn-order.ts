import type { Direction } from './timeline'

/** Who plays when, and turn order balance, the house rule that makes up for playing later. */

/** How many turns after the first player someone plays: 0 is first. */
export function turnPosition(index: number, first: number, direction: Direction, count: number): number {
  const step = direction === 'clockwise' ? 1 : -1
  return ((((index - first) * step) % count) + count) % count
}

/** What turn order balance gives: a scry on the first turn, and one mana of any colour once per game. */
export type Bonus = 'scry' | 'mana'
export const BONUSES: Bonus[] = ['scry', 'mana']

/**
 * What the player who comes `position` turns after the first one gets (0 is first): the 3rd scries 1 on their first turn, and the last one
 * has an emblem for one mana of any colour. With 3 players the 3rd is the last, and there is only the scry.
 */
export function bonusesAt(position: number, count: number): Bonus[] {
  if (count < 3) return []
  return [...(position === 2 ? ['scry' as const] : []), ...(count > 3 && position === count - 1 ? ['mana' as const] : [])]
}
