import type { ArchetypeMix } from './records'

/** A deck's style: how its 100 points are spread over the four archetypes. See "Decks" in docs/atlas-design.md. */

export type Archetype = keyof ArchetypeMix

/** In the order the style is shown in: the bar, the chips, the form. */
export const ARCHETYPES: readonly Archetype[] = ['aggro', 'control', 'combo', 'midrange']

/** The archetypes with the largest share: one, or several on an exact tie, which is a hybrid. None without a style. */
export function mainStyles(mix: ArchetypeMix | null): Archetype[] {
  if (!mix) return []
  const largest = Math.max(...ARCHETYPES.map(archetype => mix[archetype]))
  return ARCHETYPES.filter(archetype => mix[archetype] === largest)
}

export const archetypeName = (archetype: Archetype): string => archetype[0].toUpperCase() + archetype.slice(1)

/** The main style as the list shows it: "Aggro", "Aggro / Control" on a tie, "No style yet". */
export function styleName(mix: ArchetypeMix | null): string {
  return mix ? mainStyles(mix).map(archetypeName).join(' / ') : 'No style yet'
}
