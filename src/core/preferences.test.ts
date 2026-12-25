import { describe, expect, it } from 'vitest'
import { GAME_TYPES } from './game-types'
import { amoledMode, damageOf, DEFAULT_PREFERENCES, lifeOf, readPreferences, showsArt, toStartingLife } from './preferences'

describe('readPreferences', () => {
  it('gives the defaults when nothing was stored or it is not an object', () => {
    for (const stored of [undefined, null, 'x', 7, []]) expect(readPreferences(stored)).toEqual(DEFAULT_PREFERENCES)
  })

  it('keeps what makes sense', () => {
    const chosen = { lives: { duel: 30, 'two-headed-giant': 30 }, commanderDamage: { 'two-headed-giant': 'player' }, gameType: 'two-headed-giant', players: 6, turnOrderBalance: true, rollTurnOrder: false, rollTurnDirection: false, openLastTable: false, warnings: false, turnBorder: false, timer: true, reduceMotion: true, home: 'tabs', oled: false, commanderArt: true, mentionDuplicates: false, mentioned: ['decks/a decks/b'], favourites: ['decks/a'], planeSets: ['opca', 'moc'] }
    expect(readPreferences(chosen)).toEqual(chosen)
  })

  it('replaces only the fields that do not make sense', () => {
    expect(readPreferences({ startingLife: 0, players: 9, gameType: 'brawl', warnings: 'no', timer: true, home: 'bar', oled: 'yes', commanderArt: 'on', mentionDuplicates: 'no', mentioned: [3, 'players/a players/b'], planeSets: ['opca', 'ohop'] })).toEqual({ ...DEFAULT_PREFERENCES, timer: true, mentioned: ['players/a players/b'] })
    expect(readPreferences({ planeSets: [] }).planeSets).toEqual([])
    expect(readPreferences({ rollTurnOrder: 'no', rollTurnDirection: 0 })).toMatchObject({ rollTurnOrder: true, rollTurnDirection: true })
    expect(readPreferences({ players: 7 }).players).toBe(4)
    expect(readPreferences({ players: 5 }).players).toBe(5)
    expect(readPreferences({ lives: { duel: 2.5, 'free-for-all': 1000, brawl: 30, 'two-headed-giant': 30 } }).lives).toEqual({ 'two-headed-giant': 30 })
    // Free-for-all has no choice, and "off" isn't one for Two-Headed Giant.
    expect(readPreferences({ commanderDamage: { 'free-for-all': 'team', 'two-headed-giant': 'off' } }).commanderDamage).toEqual({})
  })

  it('keeps one starting life kept for all modes before 2026-12-16 for the modes whose own life is 40', () => {
    expect(readPreferences({ startingLife: 30 }).lives).toEqual({ 'free-for-all': 30, duel: 30, emperor: 30, star: 30 })
    expect(readPreferences({ startingLife: 30, lives: {} }).lives).toEqual({})
  })

  it('gives each mode its own life and commander damage unless Settings changed them', () => {
    expect(GAME_TYPES.map(type => lifeOf(DEFAULT_PREFERENCES, type))).toEqual([40, 40, 60, 60, 40, 40])
    expect(lifeOf({ ...DEFAULT_PREFERENCES, lives: { 'two-headed-giant': 30 } }, 'two-headed-giant')).toBe(30)
    expect(GAME_TYPES.map(type => damageOf(DEFAULT_PREFERENCES, type))).toEqual(['player', 'player', 'team', 'player', 'player', 'player'])
    expect(damageOf({ ...DEFAULT_PREFERENCES, commanderDamage: { 'two-headed-giant': 'player' } }, 'two-headed-giant')).toBe('player')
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

describe('toStartingLife', () => {
  it('keeps a starting life whole and from 1 to 999, whatever its sign', () => {
    expect(toStartingLife(37, 40)).toBe(37)
    expect(toStartingLife(37.6, 40)).toBe(38)
    expect(toStartingLife(0, 40)).toBe(1)
    expect(toStartingLife(-1, 40)).toBe(1)
    expect(toStartingLife(-35, 40)).toBe(1)
    expect(toStartingLife(1000, 40)).toBe(999)
  })

  it('keeps the life it had when nothing was typed', () => {
    expect(toStartingLife(Number.NaN, 30)).toBe(30)
  })
})
