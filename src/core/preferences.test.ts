import { describe, expect, it } from 'vitest'
import { amoledMode, DEFAULT_PREFERENCES, readPreferences, showsArt } from './preferences'

describe('readPreferences', () => {
  it('gives the defaults when nothing was stored or it is not an object', () => {
    for (const stored of [undefined, null, 'x', 7, []]) expect(readPreferences(stored)).toEqual(DEFAULT_PREFERENCES)
  })

  it('keeps what makes sense', () => {
    const chosen = { startingLife: 30, gameType: 'two-headed-giant', players: 6, turnOrderBalance: true, openLastTable: false, warnings: false, timer: true, reduceMotion: true, home: 'tabs', oled: false, commanderArt: true }
    expect(readPreferences(chosen)).toEqual(chosen)
  })

  it('replaces only the fields that do not make sense', () => {
    expect(readPreferences({ startingLife: 0, players: 9, gameType: 'archenemy', warnings: 'no', timer: true, home: 'bar', oled: 'yes', commanderArt: 'on' })).toEqual({ ...DEFAULT_PREFERENCES, timer: true })
    expect(readPreferences({ players: 2 }).players).toBe(4) // two players are the duel, not a free-for-all
    expect(readPreferences({ players: 5 }).players).toBe(5)
    expect(readPreferences({ startingLife: 2.5 }).startingLife).toBe(40)
    expect(readPreferences({ startingLife: 1000 }).startingLife).toBe(40)
  })

  it('has AMOLED mode on until the owner says the phone has no OLED screen', () => {
    expect(amoledMode(DEFAULT_PREFERENCES)).toBe(true)
    expect(amoledMode({ ...DEFAULT_PREFERENCES, oled: true })).toBe(true)
    expect(amoledMode({ ...DEFAULT_PREFERENCES, oled: false })).toBe(false)
  })

  it('shows commander art only when it is switched on and AMOLED mode is off', () => {
    expect(showsArt(DEFAULT_PREFERENCES)).toBe(false)
    expect(showsArt({ ...DEFAULT_PREFERENCES, commanderArt: true })).toBe(false)
    expect(showsArt({ ...DEFAULT_PREFERENCES, commanderArt: true, oled: true })).toBe(false)
    expect(showsArt({ ...DEFAULT_PREFERENCES, commanderArt: true, oled: false })).toBe(true)
    expect(showsArt({ ...DEFAULT_PREFERENCES, oled: false })).toBe(false)
  })
})
