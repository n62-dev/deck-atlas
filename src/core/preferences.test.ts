import { describe, expect, it } from 'vitest'
import { DEFAULT_PREFERENCES, readPreferences } from './preferences'

describe('readPreferences', () => {
  it('gives the defaults when nothing was stored or it is not an object', () => {
    for (const stored of [undefined, null, 'x', 7, []]) expect(readPreferences(stored)).toEqual(DEFAULT_PREFERENCES)
  })

  it('keeps what makes sense', () => {
    const chosen = { startingLife: 30, players: 3, openLastTable: false, warnings: false, timer: true, reduceMotion: true }
    expect(readPreferences(chosen)).toEqual(chosen)
  })

  it('replaces only the fields that do not make sense', () => {
    expect(readPreferences({ startingLife: 0, players: 9, warnings: 'no', timer: true })).toEqual({ ...DEFAULT_PREFERENCES, timer: true })
    expect(readPreferences({ startingLife: 2.5 }).startingLife).toBe(40)
    expect(readPreferences({ startingLife: 1000 }).startingLife).toBe(40)
  })
})
