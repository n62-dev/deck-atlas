import { deckName } from './deck-names'
import type { ListedDeck } from './deck-list'
import { mapShares, pointOf, TRIANGLE_HEIGHT, type Point } from './style-map'

/**
 * The big triangle map in Atlas, with a dot for every deck that has a style. See "Triangle map" in docs/atlas-design.md. Places here
 * are in pixels of the map's box, y downwards; the geometry of the triangle itself is src/core/style-map.ts.
 */

/** A tap picks among the dots this close to the finger, so a dot can be small and still easy to hit. */
export const TAP_REACH = 24

/** One dot: one deck, or several on exactly the same spot, by name. */
export interface Dot extends Point {
  decks: ListedDeck[]
}

/** A dot's radius as drawn; one of several decks is bigger, with their number in it. */
export const dotRadius = (dot: Dot): number => (dot.decks.length > 1 ? 10 : 6.5)

/** Where the triangle lies in a box of this size: as big as fits with room for the corner names and arrows around it, in the middle. */
export function mapPlace(width: number, height: number): (point: Point) => Point {
  const side = Math.max(0, Math.min(width - 56, (height - 70) / TRIANGLE_HEIGHT))
  const left = (width - side) / 2
  const top = (height - side * TRIANGLE_HEIGHT) / 2 + 2
  return ({ x, y }) => ({ x: left + x * side, y: top + y * side })
}

/** The decks with a style as dots, in the order given; decks on exactly the same spot are one dot. */
export function deckDots(decks: ListedDeck[], at: (point: Point) => Point): Dot[] {
  const dots = new Map<string, Dot>()
  for (const listed of decks) {
    const shares = listed.deck.mix && mapShares(listed.deck.mix)
    if (!shares) continue
    // Rounded, so that two ways to the same spot (like 33 + 33 + 33 + 1) meet.
    const key = shares.map(share => share.toFixed(6)).join(' ')
    const dot = dots.get(key) ?? { ...at(pointOf(shares)), decks: [] }
    dot.decks.push(listed)
    dots.set(key, dot)
  }
  return [...dots.values()]
}

/** The decks of the dots within reach of a tap at x, y, by name: none, one to choose, or several to offer in "Which one?". */
export function decksNear(dots: Dot[], x: number, y: number): ListedDeck[] {
  return dots
    .filter(dot => Math.hypot(dot.x - x, dot.y - y) <= TAP_REACH)
    .flatMap(dot => dot.decks)
    .sort((a, b) => deckName(a.deck).localeCompare(deckName(b.deck)))
}

/** The nearest dot within reach of a pointing mouse, if any. */
export function dotNear(dots: Dot[], x: number, y: number): Dot | null {
  const distance = (dot: Dot) => Math.hypot(dot.x - x, dot.y - y)
  return dots.filter(dot => distance(dot) <= TAP_REACH).sort((a, b) => distance(a) - distance(b))[0] ?? null
}

/** What a dot is called beside it: the deck's name, cut after 18 letters, or "3 decks". */
export function dotName(dot: Dot): string {
  if (dot.decks.length > 1) return `${dot.decks.length} decks`
  const name = deckName(dot.decks[0].deck)
  return name.length > 18 ? `${name.slice(0, 17)}…` : name
}

/**
 * Which dots get a name, those that go first first: the chosen deck, then the one pointed at, then the ones a search or a chip found
 * (`found`, null when nothing filters). With `every` (a computer) all the others follow; on a phone they get none.
 */
export function namedDots(
  dots: Dot[],
  { chosen, pointed, found, every }: { chosen: string | null; pointed: string | null; found: Set<string> | null; every: boolean }
): Dot[] {
  const has = (dot: Dot, id: string | null) => id !== null && dot.decks.some(({ deck }) => deck.id === id)
  const rank = (dot: Dot) =>
    has(dot, chosen) ? 0 : has(dot, pointed) ? 1 : found && dot.decks.some(({ deck }) => found.has(deck.id)) ? 2 : every ? 3 : null
  return dots
    .map(dot => ({ dot, rank: rank(dot) }))
    .filter((named): named is { dot: Dot; rank: number } => named.rank !== null)
    .sort((a, b) => a.rank - b.rank)
    .map(({ dot }) => dot)
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

const apart = (a: Box, b: Box) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y

/**
 * Puts names beside their dots, in the order given: right of the dot, left, above or below, the first of these that stays inside the
 * map's box and covers no dot and no name put there before. While a filter is on, the name of a dot that isn't `faded` may cover faded
 * dots (decks not found), never another name or a dot that isn't faded. A name without such a place is left out. `free` tells whether
 * another label (like "Midrange") would cover nothing, faded dots included.
 */
export function placeNames(
  dots: Dot[],
  names: { dot: Dot; width: number }[],
  size: { width: number; height: number },
  lineHeight: number,
  faded: (dot: Dot) => boolean = () => false
): { placed: Map<Dot, Box>; free: (box: Box) => boolean } {
  // A dot keeps a little room around it.
  const marks = dots.map(dot => {
    const room = dotRadius(dot) + 2.5
    return { dot, box: { x: dot.x - room, y: dot.y - room, width: 2 * room, height: 2 * room } }
  })
  const placed = new Map<Dot, Box>()
  const inside = (box: Box) => box.x >= 2 && box.y >= 2 && box.x + box.width <= size.width - 2 && box.y + box.height <= size.height - 2
  const mayCover = (own: Dot | null, dot: Dot) => dot === own || (own !== null && !faded(own) && faded(dot))
  const covers = (box: Box, own: Dot | null) =>
    marks.some(mark => !mayCover(own, mark.dot) && !apart(mark.box, box)) || [...placed.values()].some(other => !apart(other, box))

  for (const { dot, width } of names) {
    const gap = dotRadius(dot) + 2
    const sides: Box[] = [
      { x: dot.x + gap, y: dot.y - lineHeight / 2, width, height: lineHeight },
      { x: dot.x - gap - width, y: dot.y - lineHeight / 2, width, height: lineHeight },
      { x: dot.x - width / 2, y: dot.y - gap - lineHeight, width, height: lineHeight },
      { x: dot.x - width / 2, y: dot.y + gap, width, height: lineHeight },
    ]
    const box = sides.find(box => inside(box) && !covers(box, dot))
    if (box) placed.set(dot, box)
  }
  return { placed, free: box => inside(box) && !covers(box, null) }
}
