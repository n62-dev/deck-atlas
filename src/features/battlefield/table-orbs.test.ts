import { describe, expect, it } from 'vitest'
import { joins, MARK, orbSlots, orbTurns, roundMark, shortWay, slimMark } from './table-orbs'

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
  it('is an arc of 56° on the ring round the round button, at the top', () => {
    const r = 60 + MARK / 2
    const path = roundMark(120)
    expect(path).toContain(`A${r} ${r}`)
    expect(path.startsWith(`M${(-r * Math.sin((28 * Math.PI) / 180)).toFixed(2)} ${(-r * Math.cos((28 * Math.PI) / 180)).toFixed(2)}`)).toBe(true)
  })

  it('lies on the ring round the slim bar, half its width each way from the seat', () => {
    const [w, l] = [60, 300]
    const [a, b] = [w / 2 + MARK / 2, l / 2 + MARK / 2]
    // Every point on the ring: no further out than the ring's box, and along its edge.
    for (const place of [{ side: 'bottom', row: 3 }, { side: 'left', row: 2 }, { side: 'right', row: 1 }, { side: 'left', row: 3 }] as const) {
      const points = pointsOf(slimMark(w, l, place))
      expect(points).toHaveLength(2 * 30 + 1)
      for (const [x, y] of points) expect(Math.abs(x) <= a + 0.1 && Math.abs(y) <= b + 0.1).toBe(true)
    }
    // The seat at the bottom: on the bottom end, round the middle.
    const bottom = pointsOf(slimMark(w, l, { side: 'bottom', row: 3 }))
    expect(bottom[30]).toEqual([0, b])
    // A seat beside the bar: on its side, at the middle.
    const [x, y] = pointsOf(slimMark(w, l, { side: 'left', row: 2 }))[30]
    expect([x, Math.round(y)]).toEqual([-a, 0])
    // The seat above on the right: on the top right corner.
    const [cx, cy] = pointsOf(slimMark(w, l, { side: 'right', row: 1 }))[30]
    expect(cx > 0 && cx < a && cy < 0 && cy > -b).toBe(true)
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
