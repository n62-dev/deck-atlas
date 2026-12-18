import { describe, expect, it } from 'vitest'
import { linearCurve, settle, settleAt, STEPS } from './settle'

describe('the settle curve (E3 with an overshoot per motion)', () => {
  it('starts at rest, peaks at 1 + overshoot at 80 % of the time, and ends at 1', () => {
    for (const step of STEPS) {
      expect(settleAt(0, step)).toBe(0)
      expect(settleAt(0.8, step)).toBeCloseTo(1 + step / 100, 10)
      expect(settleAt(1, step)).toBeCloseTo(1, 10)
      for (let t = 0; t <= 1; t += 0.01) expect(settleAt(t, step)).toBeLessThanOrEqual(1 + step / 100 + 1e-9)
    }
  })

  it('is the mockup’s E3 with 2 %', () => {
    // E3's points as the home-look mockup had them (SETTLE in home-frame.js, in git before 2026-12-18's cleanup)
    const e3 = [0, 0.0098, 0.0388, 0.086, 0.1494, 0.2267, 0.3148, 0.4105, 0.51, 0.6095, 0.7052, 0.7933, 0.8706, 0.934, 0.9812, 1.0102, 1.02, 1.0171, 1.01, 1.0029, 1]
    e3.forEach((y, i) => expect(settleAt(i / 20, 2)).toBeCloseTo(y, 4))
  })

  it('keeps every step between 2 % and 8 %', () => {
    expect(Math.min(...STEPS)).toBe(2)
    expect(Math.max(...STEPS)).toBe(8)
  })

  it('writes CSS linear() with 21 points, from 0 to 1', () => {
    const curve = linearCurve(4)
    expect(curve).toMatch(/^linear\(0 0%, .* 1 100%\)$/)
    expect(curve.split(',')).toHaveLength(21)
    expect(curve).toContain('1.04 80%')
  })

  it('falls back to the plain raised cosine where linear() is missing (no CSS here)', () => {
    expect(settle(8)).toBe('cubic-bezier(0.37, 0, 0.63, 1)')
  })
})
