import { arc } from '../../ui/arc'

/**
 * The small orbs round the big button of the table, the bars that join them to it and the mark for whose turn it is, from
 * mockups/family-table.js (approved 2026-12-16). Everything is in px from the middle of the big button, x to the right and y down.
 */

// The orbs are menu, Planechase, dice and mana, in this order everywhere below.

/** An orb's size, the room between it and the button, and between two orbs in a row. */
const ORB = 44
const GAP = 8
const STEP = 50

/**
 * Where the orbs stand: on the lines between the tiles. Round button of `size` (2 to 4 players): top, left, right, bottom with 4 players
 * and Two-Headed Giant; up (mana above menu), left and right with 3; two each side along the middle with 2. The slim bar of 5 and 6
 * players, `size` wide and `long` long: at both ends, on the lines between the rows, which lie 8.5 px inside its ends (it reaches 11 px
 * over the middle row, and the gap between rows is 5 px). A duel's row that is wider than the table, `width` (Chrome's zoom at 200 %,
 * et-13), stands two and two beside the button, one above the line and one below, clear of the names in the middle of the tiles.
 */
export function orbSlots(count: number, size: number, long: number, width = Infinity): [number, number][] {
  const out = size / 2 + GAP + ORB / 2
  if (count >= 5) {
    const end = long / 2 - 8.5
    return [[-out, -end], [out, -end], [-out, end], [out, end]]
  }
  if (count === 3) return [[0, -out], [-out, 0], [out, 0], [0, -out - STEP]]
  if (count === 2) {
    return out + STEP + ORB / 2 <= width / 2 ? [[-out - STEP, 0], [-out, 0], [out, 0], [out + STEP, 0]] : [[-out, -STEP / 2], [-out, STEP / 2], [out, -STEP / 2], [out, STEP / 2]]
  }
  return [[0, -out], [-out, 0], [out, 0], [0, out]]
}

/**
 * The short dark grey bars that join each orb to the button: from the button's middle (from its middle line for the slim bar, `long` long;
 * 0 for the round button) to the orb's. Only the few px between them show; an orb further out is joined through the one before it.
 */
export function joins(slots: [number, number][], long: number): [number, number, number, number][] {
  return slots.map(([x, y]) => [0, long ? Math.max(-long / 2, Math.min(long / 2, y)) : 0, x, y])
}

/** Which orbs' rings turn anticlockwise, so that neighbours turn opposite ways. With 3 players mana stands above menu, beside nothing else. */
export const orbTurns = (count: number): boolean[] => (count === 3 ? [false, true, true, true] : [false, true, true, false])

/**
 * How wide the mark for whose turn it is is, the same on the round button and the slim bar: from the button's edge out to 4 px, 1 px past
 * the 3 px grey ring. No wider, as the names beside the slim bar begin 4.1 px from its edge.
 */
export const MARK = 4

/** A box in px from the middle of the big button, x to the right and y down. */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Where a point lies seen from the middle, in degrees clockwise from the top. */
const angleOf = (x: number, y: number): number => (Math.atan2(x, -y) * 180) / Math.PI
/** An angle as the nearest to 0: between −180 and 180. */
const near = (degrees: number): number => ((((degrees + 180) % 360) + 360) % 360) - 180

/**
 * The angles that the tiles of whoever's turn it is take as seen from the middle of the big button (Norman, et-33): from the first to the
 * last, in degrees clockwise from the top, `from` ≤ `to`. With 4 players a quarter, a tile at an end with 2 and 3 players a half, both
 * teammates of Two-Headed Giant a half (the slim bar of 5 and 6 players has its own rule, slimMark). The boxes include half the gap round
 * the tiles, so that the tiles round the button take the whole round. A box's corners are its outermost points, seen from outside it; a
 * corner at the middle itself (within 3 px: where four tiles meet) says nothing.
 */
export function spanOf(boxes: Box[]): [number, number] {
  const corners = boxes
    .flatMap(({ x, y, width, height }) => [[x, y], [x + width, y], [x, y + height], [x + width, y + height]])
    .filter(([x, y]) => Math.hypot(x, y) > 3)
  const toward = angleOf(
    boxes.reduce((sum, box) => sum + box.x + box.width / 2, 0),
    boxes.reduce((sum, box) => sum + box.y + box.height / 2, 0),
  )
  const offsets = corners.map(([x, y]) => near(angleOf(x, y) - toward))
  return [toward + Math.min(...offsets), toward + Math.max(...offsets)]
}

/** The round button's mark: an arc on the grey ring, `degrees` wide, round the top. It is turned to whoever's turn it is. */
export const roundMark = (size: number, degrees: number): string => arc(size / 2 + MARK / 2, -degrees / 2, degrees / 2)

/**
 * The slim bar's mark, on the grey ring round the bar (`size` wide, `long` long, with corners of .35 its width), from gap line to gap line as
 * on the round button (Norman, 2026-12-18): the gaps between the tiles cut the ring into pieces, and the tiles whose turn it is (`turn`, by
 * the index of `tiles`) get the pieces that lie against them. Each point of the ring belongs to the tile nearest to it, the tiles with half
 * the gap round them, so that they meet on the gap lines: a tile beside the bar gets that side, a corner tile its half of the bar's end and
 * the corner down to its gap line, the wide tile at the end of 5 players the whole end and both corners. A piece ends exactly on the line.
 */
export function slimMark(size: number, long: number, tiles: Box[], turn: boolean[]): string {
  const [a, b, r] = [size / 2 + MARK / 2, long / 2 + MARK / 2, size * 0.35 + MARK / 2]
  const points = ringPoints(a, b, r)
  const away = ([x, y]: [number, number], box: Box) =>
    Math.hypot(Math.max(box.x - x, 0, x - box.x - box.width), Math.max(box.y - y, 0, y - box.y - box.height))
  const lit = (point: [number, number]): boolean => {
    const distances = tiles.map(box => away(point, box))
    return turn[distances.indexOf(Math.min(...distances))] === true
  }
  const on = points.map(lit)
  const text = (run: [number, number][]) => `M${run.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`
  if (on.every(Boolean)) return `${text(points)}Z`
  // Where the ring crosses a gap line, between a point and the next, one lit and the other not: halved until it is within 0.01 px, always
  // from the first, so that the pieces on both sides of a line end on the same point.
  const crossing = (first: [number, number], next: [number, number]): [number, number] => {
    const at = (t: number): [number, number] => [first[0] + (next[0] - first[0]) * t, first[1] + (next[1] - first[1]) * t]
    const side = lit(first)
    let [low, high] = [0, 1]
    for (let i = 0; i < 8; i++) [low, high] = lit(at((low + high) / 2)) === side ? [(low + high) / 2, high] : [low, (low + high) / 2]
    return at((low + high) / 2)
  }
  const pieces: string[] = []
  const n = points.length
  for (let start = 0; start < n; start++) {
    if (!on[start] || on[(start - 1 + n) % n]) continue
    const run: [number, number][] = [crossing(points[(start - 1 + n) % n], points[start])]
    let k = start
    while (on[k % n]) run.push(points[k++ % n])
    run.push(crossing(points[(k - 1) % n], points[k % n]))
    pieces.push(text(run))
  }
  return pieces.join('')
}

/** A rounded rectangle round the middle, half `a` wide and half `b` high with corners of radius `r`: a point every px, clockwise from the top. */
function ringPoints(a: number, b: number, r: number): [number, number][] {
  const points: [number, number][] = []
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1)))
    for (let i = 0; i < n; i++) points.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n])
  }
  const corner = (cx: number, cy: number, from: number) => {
    const n = Math.round((r * Math.PI) / 2)
    for (let i = 0; i < n; i++) {
      const t = ((from + (90 * i) / n) * Math.PI) / 180
      points.push([cx + r * Math.sin(t), cy - r * Math.cos(t)])
    }
  }
  line(0, -b, a - r, -b)
  corner(a - r, -b + r, 0)
  line(a, -b + r, a, b - r)
  corner(a - r, b - r, 90)
  line(a - r, b, -a + r, b)
  corner(-a + r, b - r, 180)
  line(-a, b - r, -a, -b + r)
  corner(-a + r, -b + r, 270)
  line(-a + r, -b, 0, -b)
  return points
}

/** From `from` to the share `to` of a turn, the short way round. `from` counts on over the top, so a mark that follows it never jumps back. */
export function shortWay(from: number, to: number): number {
  const step = (((to - from + 0.5) % 1) + 1) % 1
  return from + step - 0.5
}
