import { describe, expect, it } from 'vitest'
import { KNOCK_OUT_HOWS } from '../../core/timeline'
import { GRAVES, LAST_HITS, lineFor } from './gravestone'

describe('gravestones', () => {
  it('have a symbol and at least one short line for every way of going out', () => {
    for (const how of KNOCK_OUT_HOWS) {
      expect(GRAVES[how].icon, how).toBeDefined()
      expect(GRAVES[how].lines.length, how).toBeGreaterThan(0)
      for (const line of GRAVES[how].lines) expect(line.length, line).toBeLessThanOrEqual(60)
    }
  })

  it('have lines of their own for the last hits, only when life ran out', () => {
    for (const lines of Object.values(LAST_HITS)) for (const line of lines) expect(line.length, line).toBeLessThanOrEqual(60)
    expect(lineFor('life', 0, 'burned')).toBe('Burned')
    expect(new Set(LAST_HITS.devoured.map((_, seed) => lineFor('life', seed, 'devoured'))).size).toBe(12)
    expect(lineFor('poison', 0, 'burned')).toBe(GRAVES.poison.lines[0])
  })

  it('show the same line for the same seed, and use every line', () => {
    expect(lineFor('life', 7)).toBe(lineFor('life', 7))
    expect(new Set(GRAVES.life.lines.map((_, seed) => lineFor('life', seed)))).toEqual(new Set(GRAVES.life.lines))
    expect(lineFor('other', 12345)).toBe(GRAVES.other.lines[12345 % GRAVES.other.lines.length])
  })
})
