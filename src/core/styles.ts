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

/** The style is entered in steps of this many points. See "Entering the style" in docs/atlas-design.md. */
export const STYLE_STEP = 5

export const NO_SHARES: ArchetypeMix = { aggro: 0, control: 0, combo: 0, midrange: 0 }

/** Points of the 100 that aren't given yet. */
export const leftToGive = (shares: ArchetypeMix): number => 100 - ARCHETYPES.reduce((sum, archetype) => sum + shares[archetype], 0)

/**
 * One step more (1) or less (−1) of an archetype, kept between 0 and what is left to give. A style from the old page may have shares
 * like 33, so a step can be smaller than 5. The same shares when nothing can change.
 */
export function stepShare(shares: ArchetypeMix, archetype: Archetype, direction: 1 | -1): ArchetypeMix {
  const most = shares[archetype] + leftToGive(shares)
  const share = Math.min(most, Math.max(0, shares[archetype] + direction * STYLE_STEP))
  return share === shares[archetype] ? shares : { ...shares, [archetype]: share }
}

/** What can be saved: the style when all 100 are given, null (no style) when none are, undefined while some are left. */
export function styleToSave(shares: ArchetypeMix): ArchetypeMix | null | undefined {
  const left = leftToGive(shares)
  return left === 0 ? { ...shares } : left === 100 ? null : undefined
}
