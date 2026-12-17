import { arc } from '../../ui/arc'
import type { Place } from './table-layout'

/**
 * The small orbs round the big button of the table, the bars that join them to it and the mark for whose turn it is, from
 * mockups/family-table.js (approved 2026-12-16). Everything is in px from the middle of the big button, x to the right and y down.
 */

/** Menu, Planechase, dice and mana, in this order everywhere below. */
export const TABLE_ORBS = ['menu', 'planechase', 'dice', 'mana'] as const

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

/** The round button's mark: an arc of 56° on the grey ring, at the top. It is turned to whoever's turn it is. */
export const roundMark = (size: number): string => arc(size / 2 + MARK / 2, -28, 28)

/**
 * The slim bar's mark, on the grey ring round the bar (`size` wide, `long` long, with corners of .35 its width), half the bar's width along
 * the ring each way from the seat's place: the bottom end for the seat at the bottom, the side for a seat beside the bar (its row), the
 * corner for the seats above and below it.
 */
export function slimMark(size: number, long: number, { side, row }: Place): string {
  const [a, b, r] = [size / 2 + MARK / 2, long / 2 + MARK / 2, size * 0.35 + MARK / 2]
  const points = ringPoints(a, b, r)
  const [x, y, bend] = [side === 'left' ? -1 : 1, row < 2 ? -1 : 1, r * (1 - Math.SQRT1_2)]
  const [px, py] = side === 'bottom' ? [0, b] : row === 2 ? [x * a, 0] : [x * (a - bend), y * (b - bend)]
  const distance = ([qx, qy]: [number, number]) => Math.hypot(qx - px, qy - py)
  const at = points.reduce((best, point, i) => (distance(point) < distance(points[best]) ? i : best), 0)
  const reach = Math.round(size / 2)
  const part = Array.from({ length: 2 * reach + 1 }, (_, k) => points[(at - reach + k + points.length) % points.length])
  return `M${part.map(([qx, qy]) => `${qx.toFixed(1)} ${qy.toFixed(1)}`).join('L')}`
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
