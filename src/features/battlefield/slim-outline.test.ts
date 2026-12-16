import { describe, expect, it } from 'vitest'
import { outlinePath, shareNearest, shortWay } from './slim-outline'

// A bar 50 wide and 200 high, and a line right on its edge.
const at = (x: number, y: number) => shareNearest(x, y, 25, 100, 0)

describe('the outline of the slim device', () => {
  it('starts at the top and goes clockwise: right a quarter, bottom half, left three quarters', () => {
    expect(at(0, -300)).toBeCloseTo(0)
    expect(at(300, 0)).toBeCloseTo(0.25)
    expect(at(0, 300)).toBeCloseTo(0.5)
    expect(at(-300, 0)).toBeCloseTo(0.75)
  })

  it('finds the nearest point on a straight edge by its length', () => {
    // Corners have a radius of 17.5, so the right edge is straight from y -82.5 to 82.5.
    const whole = 4 * (7.5 + (Math.PI / 2) * 17.5 + 82.5)
    expect(at(100, -40)).toBeCloseTo(0.25 - 40 / whole)
    expect(at(100, 40)).toBeCloseTo(0.25 + 40 / whole)
    expect(at(-100, 40)).toBeCloseTo(0.75 - 40 / whole)
    expect(at(5, -300)).toBeCloseTo(5 / whole)
  })

  it('finds the middle of a rounded corner on its diagonal', () => {
    const whole = 4 * (7.5 + (Math.PI / 2) * 17.5 + 82.5)
    expect(at(7.5 + 100, -82.5 - 100)).toBeCloseTo((7.5 + (Math.PI / 4) * 17.5) / whole)
  })

  it('never goes backwards on the way round', () => {
    const shares = Array.from({ length: 719 }, (_, i) => {
      const angle = ((i + 1) * Math.PI) / 360
      return at(400 * Math.sin(angle), -400 * Math.cos(angle))
    })
    shares.slice(1).forEach((share, i) => expect(share).toBeGreaterThanOrEqual(shares[i] - 1e-9))
  })

  it('draws the same line, further out by the distance asked for', () => {
    expect(outlinePath(25, 100, 0)).toBe('M0 -100H7.5A17.5 17.5 0 0 1 25 -82.5V82.5A17.5 17.5 0 0 1 7.5 100H-7.5A17.5 17.5 0 0 1 -25 82.5V-82.5A17.5 17.5 0 0 1 -7.5 -100Z')
    expect(outlinePath(25, 100, 5)).toBe('M0 -105H9A21 21 0 0 1 30 -84V84A21 21 0 0 1 9 105H-9A21 21 0 0 1 -30 84V-84A21 21 0 0 1 -9 -105Z')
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
