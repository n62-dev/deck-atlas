import { describe, expect, it } from 'vitest'
import type { ArchetypeMix } from './records'
import { mapShares, pointOf, TRIANGLE_HEIGHT, ZONES, type MapShares } from './style-map'

const mix = (aggro: number, control: number, combo: number, midrange: number): ArchetypeMix => ({ aggro, control, combo, midrange })
const rounded = (shares: readonly number[]) => shares.map(share => Math.round(share * 1000) / 1000)
const cornersOf = (name: string) => ZONES.find(zone => zone.name === name)!.corners.map(rounded)

describe('the place of a style', () => {
  it('is a corner for a pure style, and the centre for pure midrange', () => {
    expect(mapShares(mix(100, 0, 0, 0))).toEqual([1, 0, 0])
    expect(pointOf([1, 0, 0])).toEqual({ x: 0.5, y: 0 })
    expect(pointOf([0, 1, 0])).toEqual({ x: 1, y: TRIANGLE_HEIGHT })
    expect(pointOf([0, 0, 1])).toEqual({ x: 0, y: TRIANGLE_HEIGHT })
    expect(rounded(mapShares(mix(0, 0, 0, 100))!)).toEqual([0.333, 0.333, 0.333])
  })

  it('lets a midrange share m pull like m/3 on each corner', () => {
    expect(rounded(mapShares(mix(60, 0, 0, 40))!)).toEqual([0.733, 0.133, 0.133])
    expect(rounded(mapShares(mix(0, 30, 20, 50))!)).toEqual([0.167, 0.467, 0.367])
  })

  it('counts shares that are not all given yet as they are, and has none without points', () => {
    expect(mapShares(mix(15, 0, 5, 0))).toEqual([0.75, 0, 0.25])
    expect(mapShares(mix(0, 0, 0, 0))).toBeNull()
  })

  // The old page drew its map 800 wide, the triangle 492 high from y 56, and put a deck at the weighted centre of the corners and the
  // middle. A dot lands where it did there.
  it('is where the old page put the dot', () => {
    const [top, height] = [56, 492]
    const half = height / Math.sqrt(3)
    const old = {
      aggro: [400, top], control: [400 + half, top + height], combo: [400 - half, top + height], midrange: [400, top + (2 * height) / 3],
    }
    const oldDot = (m: ArchetypeMix) => {
      const total = m.aggro + m.control + m.combo + m.midrange
      return [0, 1].map(axis => (Object.keys(old) as (keyof typeof old)[]).reduce((sum, style) => sum + (old[style][axis] * m[style]) / total, 0))
    }
    for (const m of [mix(60, 0, 0, 40), mix(0, 30, 20, 50), mix(5, 15, 40, 40), mix(0, 20, 70, 10), mix(33, 33, 0, 34), mix(0, 0, 0, 100)]) {
      const { x, y } = pointOf(mapShares(m)!)
      const [oldX, oldY] = oldDot(m)
      expect(400 - half + x * 2 * half).toBeCloseTo(oldX, 9)
      expect(top + (y / TRIANGLE_HEIGHT) * height).toBeCloseTo(oldY, 9)
    }
  })
})

describe('the zones', () => {
  it('give each corner the part where its share is the largest', () => {
    expect(cornersOf('aggro')).toEqual([[1, 0, 0], [0.5, 0.5, 0], [0.333, 0.333, 0.333], [0.5, 0, 0.5]])
    expect(cornersOf('control')).toContainEqual([0, 1, 0])
    expect(cornersOf('combo')).toContainEqual([0, 0, 1])
  })

  it('make midrange a hexagon where no corner has more than 0.55', () => {
    const hexagon = cornersOf('midrange')
    expect(hexagon).toHaveLength(6)
    for (const corner of hexagon) expect(Math.max(...corner)).toBe(0.55)
    expect(hexagon).toContainEqual([0.55, 0.45, 0])
    expect(hexagon).toContainEqual([0.55, 0, 0.45])
  })

  it('make tempo a band on the aggro–control edge: both at least 0.3, combo at most 0.15', () => {
    const band = cornersOf('tempo')
    expect(band).toHaveLength(4)
    for (const corner of [[0.7, 0.3, 0], [0.3, 0.7, 0], [0.3, 0.55, 0.15], [0.55, 0.3, 0.15]]) expect(band).toContainEqual(corner)
  })

  it('are drawn tempo over the others, and midrange over the corners', () => {
    expect(ZONES.map(zone => zone.name)).toEqual(['aggro', 'control', 'combo', 'midrange', 'tempo'])
  })

  it('stay inside the triangle', () => {
    for (const { corners } of ZONES)
      for (const corner of corners as MapShares[]) {
        expect(corner.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9)
        for (const share of corner) expect(share).toBeGreaterThanOrEqual(-1e-9)
      }
  })
})
