import type { WinningMoveType } from '../../core/ending'

/** Words for the end screen. */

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

export function ordinal(place: number): string {
  const ending = place % 100 >= 11 && place % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[place % 10] ?? 'th'
  return `${place}${ending}`
}

export function duration(ms: number): string {
  const minutes = Math.round(ms / 60_000)
  if (minutes < 1) return 'under a minute'
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

/** "Anna", "Anna and Ben", "Anna, Ben and Cy". */
export function listOf(names: string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}
