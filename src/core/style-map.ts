import type { ArchetypeMix } from './records'
import type { Archetype } from './styles'

/**
 * The triangle map's geometry, taken over from the old page. See "Geometry, taken over from the old page" in docs/atlas-design.md.
 * Aggro is the top corner, control bottom right, combo bottom left; midrange is the centre.
 */

export type Corner = Exclude<Archetype, 'midrange'>
export const CORNERS: readonly Corner[] = ['aggro', 'control', 'combo']

/** Each beats the next: aggro beats control, control beats combo, combo beats aggro. The arrows on the edges point that way. */
export const BEATS: readonly (readonly [Corner, Corner])[] = [['aggro', 'control'], ['control', 'combo'], ['combo', 'aggro']]

/** A place on the map as the shares of aggro, control and combo, which add up to 1. */
export type MapShares = readonly [aggro: number, control: number, combo: number]

/**
 * Where a style sits: at the weighted centre of its shares, where a midrange share `m` pulls like `m/3` on each corner. Shares that
 * don't add up to 100 yet (while the style is entered) count as they are. Null without any points.
 */
export function mapShares(mix: ArchetypeMix): MapShares | null {
  const [aggro, control, combo] = CORNERS.map(corner => mix[corner] + mix.midrange / 3)
  const total = aggro + control + combo
  return total ? [aggro / total, control / total, combo / total] : null
}

export interface Point {
  x: number
  y: number
}

/** The corners on a triangle with sides of 1, y downwards. */
export const TRIANGLE_HEIGHT = Math.sqrt(3) / 2
export const CORNER_POINTS: Record<Corner, Point> = {
  aggro: { x: 0.5, y: 0 },
  control: { x: 1, y: TRIANGLE_HEIGHT },
  combo: { x: 0, y: TRIANGLE_HEIGHT },
}

/** Where `shares` lie on that triangle. */
export function pointOf(shares: MapShares): Point {
  return {
    x: CORNERS.reduce((x, corner, i) => x + CORNER_POINTS[corner].x * shares[i], 0),
    y: CORNERS.reduce((y, corner, i) => y + CORNER_POINTS[corner].y * shares[i], 0),
  }
}

/** Midrange is where no corner has more than this: a hexagon. Norman's decision of 2026-11-13. */
export const MIDRANGE_MOST = 0.55
/** Tempo is a band on the edge between aggro and control: both at least this much, and combo at most TEMPO_COMBO_MOST. */
export const TEMPO_LEAST = 0.3
export const TEMPO_COMBO_MOST = 0.15

export type ZoneName = Archetype | 'tempo'

/** A rule that a place inside a zone meets: at least 0. */
type Rule = (shares: MapShares) => number

/** The part of `polygon` that meets `rule`. A convex polygon stays convex. */
function clip(polygon: MapShares[], rule: Rule): MapShares[] {
  return polygon.flatMap((p, i) => {
    const q = polygon[(i + 1) % polygon.length]
    const [fp, fq] = [rule(p), rule(q)]
    const kept: MapShares[] = fp >= 0 ? [p] : []
    if (fp >= 0 !== fq >= 0) {
      const t = fp / (fp - fq)
      kept.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), p[2] + t * (q[2] - p[2])])
    }
    return kept
  })
}

const zone = (name: ZoneName, ...rules: Rule[]) => ({ name, corners: rules.reduce(clip, [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as MapShares[]) })
const largest = (i: number): Rule[] => [0, 1, 2].filter(j => j !== i).map(j => shares => shares[i] - shares[j])

/**
 * The zones, guides and not data, in the order they are drawn: tempo lies over the others and midrange over the corners. A corner's
 * zone is where its share is the largest.
 */
export const ZONES: readonly { name: ZoneName; corners: MapShares[] }[] = [
  ...CORNERS.map((corner, i) => zone(corner, ...largest(i))),
  zone('midrange', ...[0, 1, 2].map((i): Rule => shares => MIDRANGE_MOST - shares[i])),
  zone('tempo', shares => shares[0] - TEMPO_LEAST, shares => shares[1] - TEMPO_LEAST, shares => TEMPO_COMBO_MOST - shares[2]),
]
