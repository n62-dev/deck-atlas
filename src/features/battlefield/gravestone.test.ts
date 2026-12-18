import { describe, expect, it } from 'vitest'
import { KNOCK_OUT_HOWS } from '../../core/timeline'
import { GRAVES, lineFor } from './gravestone'

describe('gravestones', () => {
  it('have a symbol and at least one short line for every way of going out', () => {
    for (const how of KNOCK_OUT_HOWS) {
      expect(GRAVES[how].icon, how).toBeDefined()
      expect(GRAVES[how].lines.length, how).toBeGreaterThan(0)
      for (const line of GRAVES[how].lines) expect(line.length, line).toBeLessThanOrEqual(60)
    }
  })

  it('show the same line for the same seed, and use every line', () => {
    expect(lineFor('life', 7)).toBe(lineFor('life', 7))
    expect(new Set(GRAVES.life.lines.map((_, seed) => lineFor('life', seed)))).toEqual(new Set(GRAVES.life.lines))
    expect(lineFor('other', 12345)).toBe(GRAVES.other.lines[12345 % GRAVES.other.lines.length])
  })
})
