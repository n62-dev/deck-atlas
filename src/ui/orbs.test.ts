import { describe, expect, it } from 'vitest'
import { anticlockwiseRound, ringPage, RING, typeAngles } from './orbs'

describe('where the orbs stand round the device', () => {
  it('puts 3 types where the portals stand: the first at the top, then right and left down at 120°', () => {
    expect(typeAngles(3)).toEqual([0, 120, -120])
  })

  it('puts the first two of an even number either side of the top, right first, then right, left going down', () => {
    expect(typeAngles(4)).toEqual([40, -40, 120, -120])
    expect(typeAngles(6)).toEqual([24, -24, 72, -72, 120, -120])
  })

  it('spreads any number evenly from −120° to 120°, and leaves the bottom free', () => {
    for (let n = 2; n <= RING; n++) {
      const angles = typeAngles(n)
      expect(angles).toHaveLength(n)
      const sorted = [...angles].sort((a, b) => a - b)
      expect(sorted[0]).toBe(-120)
      expect(sorted[n - 1]).toBe(120)
      const steps = sorted.slice(1).map((a, i) => a - sorted[i])
      for (const step of steps) expect(step).toBeCloseTo(240 / (n - 1))
    }
    expect(typeAngles(1)).toEqual([0])
  })
})

describe('which way the rings turn', () => {
  it('turns neighbours opposite ways; with three portals evenly round, Atlas and Chronicle match across the gap between them', () => {
    expect(anticlockwiseRound([0, 120, 240])).toEqual([false, true, false])
  })

  it('alternates going round for an even number', () => {
    const angles = typeAngles(4)
    const ccw = anticlockwiseRound(angles)
    const round = angles.map((a, i) => ({ a: (a + 360) % 360, ccw: ccw[i] })).sort((x, y) => x.a - y.a)
    round.forEach((orb, i) => expect(orb.ccw).not.toBe(round[(i + 1) % round.length].ccw))
  })
})

describe('more types than fit', () => {
  const types = ['a', 'b', 'c', 'd', 'e', 'f', 'g']

  it('shows all of up to 6', () => {
    expect(ringPage(types.slice(0, 6), 0)).toEqual({ shown: types.slice(0, 6), page: 0, pages: 1 })
  })

  it('shows 5 a page with 7 or more, and comes back to the first page after the last', () => {
    expect(ringPage(types, 0)).toEqual({ shown: types.slice(0, 5), page: 0, pages: 2 })
    expect(ringPage(types, 1)).toEqual({ shown: ['f', 'g'], page: 1, pages: 2 })
    expect(ringPage(types, 2)).toEqual({ shown: types.slice(0, 5), page: 0, pages: 2 })
  })
})
