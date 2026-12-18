import { describe, expect, it } from 'vitest'
import { joins, MARK, orbSlots, orbTurns, roundMark, shortWay, slimMark, spanOf } from './table-orbs'

/** The points of a path of straight lines. */
const pointsOf = (path: string) => path.slice(1).split('L').map(point => point.split(' ').map(Number))

describe('the orbs round the big button', () => {
  const out = 120 / 2 + 8 + 22

  it('stand on the lines between the tiles: a cross with 4 players, up and sideways with 3, in a row with 2', () => {
    expect(orbSlots(4, 120, 0)).toEqual([[0, -out], [-out, 0], [out, 0], [0, out]])
    expect(orbSlots(3, 120, 0)).toEqual([[0, -out], [-out, 0], [out, 0], [0, -out - 50]])
    expect(orbSlots(2, 120, 0)).toEqual([[-out - 50, 0], [-out, 0], [out, 0], [out + 50, 0]])
    // A duel's row that doesn't fit the table stands two and two beside the button.
    expect(orbSlots(2, 120, 0, 2 * (out + 72))).toEqual([[-out - 50, 0], [-out, 0], [out, 0], [out + 50, 0]])
    expect(orbSlots(2, 120, 0, 2 * (out + 71))).toEqual([[-out, -25], [-out, 25], [out, -25], [out, 25]])
  })

  it('stand at both ends of the slim bar, on the lines between the rows', () => {
    const x = 60 / 2 + 8 + 22
    for (const count of [5, 6]) expect(orbSlots(count, 60, 300)).toEqual([[-x, -141.5], [x, -141.5], [-x, 141.5], [x, 141.5]])
  })

  it('are joined to the middle of the round button, and to the middle line of the slim bar', () => {
    expect(joins([[0, -90], [90, 0]], 0)).toEqual([[0, 0, 0, -90], [0, 0, 90, 0]])
    expect(joins([[-60, -141.5], [60, 141.5]], 300)).toEqual([[0, -141.5, -60, -141.5], [0, 141.5, 60, 141.5]])
    expect(joins([[0, -200]], 300)).toEqual([[0, -150, 0, -200]])
  })

  it('turn the other way from their neighbours', () => {
    expect(orbTurns(4)).toEqual([false, true, true, false])
    expect(orbTurns(3)).toEqual([false, true, true, true])
  })
})

describe('the mark for whose turn it is', () => {
  // A table of 4 at 412 x 915: tiles of 198.5 x 450 with half the gap of 5 px round them, seen from the middle of the big button, where
  // they meet; the middle may be a little off.
  const [w, h, g] = [201, 452.5, 0.4]
  const topLeft = { x: -g - w, y: -g - h, width: w, height: h }
  const topRight = { x: g, y: -g - h, width: w, height: h }
  const bottomLeft = { x: -g - w, y: g, width: w, height: h }

  it('covers the angles the tile takes from the middle: a quarter with 4 players', () => {
    const [from, to] = spanOf([topRight])
    expect(from).toBeCloseTo(0, 0)
    expect(to).toBeCloseTo(90, 0)
    const [left, up] = spanOf([topLeft])
    expect(left).toBeCloseTo(-90, 0)
    expect(up).toBeCloseTo(0, 0)
  })

  it('a half for a tile across the whole table (2 and 3 players), and for both teammates of Two-Headed Giant', () => {
    const [from, to] = spanOf([{ x: -g - w, y: g, width: 2 * w + 2 * g, height: 300 }])
    expect(from).toBeCloseTo(90, 0)
    expect(to).toBeCloseTo(270, 0)
    const [left, right] = spanOf([topLeft, bottomLeft])
    expect(left).toBeCloseTo(-180, 0)
    expect(right).toBeCloseTo(0, 0)
  })

  it('is an arc of that many degrees on the ring round the round button, round the top', () => {
    const r = 60 + MARK / 2
    const path = roundMark(120, 90)
    expect(path).toContain(`A${r} ${r}`)
    expect(path.startsWith(`M${(-r * Math.sin(Math.PI / 4)).toFixed(2)} ${(-r * Math.cos(Math.PI / 4)).toFixed(2)}`)).toBe(true)
  })

  it('lies on the ring round the slim bar, where the tile is seen from its middle', () => {
    // 6 players: a bar 60 wide and 300 long in the middle row of tiles 198.5 x 290.
    const [bw, bl, th] = [60, 300, 290]
    const [a, b] = [bw / 2 + MARK / 2, bl / 2 + MARK / 2]
    const beside = { x: -g - w, y: -th / 2, width: w, height: th }
    const above = { x: g, y: -th / 2 - 5 - th, width: w, height: th }
    for (const tile of [beside, above]) {
      const points = pointsOf(slimMark(bw, bl, spanOf([tile])))
      expect(points.length).toBeGreaterThan(30)
      for (const [x, y] of points) expect(Math.abs(x) <= a + 0.1 && Math.abs(y) <= b + 0.1).toBe(true)
    }
    // Beside the bar: its whole side, from end to end.
    const side = pointsOf(slimMark(bw, bl, spanOf([beside])))
    expect(side.every(([x]) => x <= 0)).toBe(true)
    expect(Math.min(...side.map(([, y]) => y))).toBeLessThan(-b + 5)
    expect(Math.max(...side.map(([, y]) => y))).toBeGreaterThan(b - 5)
    // Above on the right: the upper end of the right side and the corner, not the lower half.
    const corner = pointsOf(slimMark(bw, bl, spanOf([above])))
    expect(corner.every(([x, y]) => x >= 0 && y < 0)).toBe(true)
    expect(corner.some(([x, y]) => x === a && y > -b / 2)).toBe(true)
  })
})

describe('the short way round', () => {
  it('goes over the top in either direction', () => {
    expect(shortWay(0.9, 0.1)).toBeCloseTo(1.1)
    expect(shortWay(0.1, 0.9)).toBeCloseTo(-0.1)
  })

  it('keeps counting after several rounds', () => {
    expect(shortWay(2.75, 0)).toBeCloseTo(3)
    expect(shortWay(-1.25, 0.5)).toBeCloseTo(-1.5)
  })
})
