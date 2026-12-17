/**
 * Where the small orbs stand round the atlas device, and which way their rings turn (mockups/device-family.js, approved 2026-12-16).
 * Angles are degrees clockwise from the top.
 */

/** The lowest places round the device: the portals of Settings and Chronicle, and the outermost orbs for the type of game. */
export const LOWEST = 120

/** At most this many orbs stand round the device; with more types of game the last place is "More", which turns to the next ones. */
export const RING = 6

/**
 * Where `n` orbs stand: evenly on the arc from −LOWEST to LOWEST through the top, so the bottom stays free for the window below. The first
 * takes the place nearest the top (with an even number the one right of it), then right, left, right… going down.
 */
export function typeAngles(n: number): number[] {
  if (n === 1) return [0]
  const places = Array.from({ length: n }, (_, k) => -LOWEST + (k * 2 * LOWEST) / (n - 1))
  return places.sort((a, b) => Math.abs(a) - Math.abs(b) || b - a)
}

/**
 * Which orbs on a ring turn anticlockwise: going round, each turns the other way from the one before. With an odd number one pair must
 * turn the same way, so the count starts after the widest gap and that pair stands across it.
 */
export function anticlockwiseRound(angles: number[]): boolean[] {
  const round = angles.map(a => (a + 360) % 360)
  const sorted = [...round].sort((a, b) => a - b)
  const n = sorted.length
  const gap = (j: number) => (sorted[(j + 1) % n] - sorted[j] + 360) % 360 || 360
  let widest = 0
  sorted.forEach((_, j) => gap(j) >= gap(widest) && (widest = j))
  return round.map(a => (sorted.indexOf(a) - widest - 1 + n) % 2 === 1)
}

/** The page of the ring that shows: its types, and with more than RING types how many pages there are (1 otherwise). */
export function ringPage<T>(all: readonly T[], page: number): { shown: T[]; page: number; pages: number } {
  if (all.length <= RING) return { shown: [...all], page: 0, pages: 1 }
  const pages = Math.ceil(all.length / (RING - 1))
  const at = ((page % pages) + pages) % pages
  return { shown: all.slice(at * (RING - 1), (at + 1) * (RING - 1)), page: at, pages }
}
