import type { WinningMoveType } from '../core/ending'
import type { KnockOutHow } from '../core/timeline'

/** Words for a game, the same at the end of a game in Battlefield and on a game's page in Chronicle. */

/** How a player went out, as in "Fenn is out, poison". */
export const HOW: Record<KnockOutHow, string> = {
  life: '0 life',
  'commander-damage': 'commander damage',
  poison: 'poison',
  'empty-library': 'empty library',
  'gave-up': 'gave up',
  'card-says-lose': 'card says “you lose”',
  'card-effect': 'card effect',
  other: 'other',
}

/** The types of the winning move as the chips show them, in this order. */
export const MOVE_TYPES: [WinningMoveType, string][] = [
  ['combat-damage', 'Combat damage'],
  ['commander-damage', 'Commander damage'],
  ['other-damage', 'Other damage'],
  ['poison', 'Poison'],
  ['combo', 'Combo'],
  ['empty-library', 'Empty library'],
  ['card-says-win', 'Card says “you win”'],
  ['gave-up', 'Gave up'],
  ['other', 'Other'],
]

/** "Anna", "Anna and Ben", "Anna, Ben and Cy". */
export function listOf(names: string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}
