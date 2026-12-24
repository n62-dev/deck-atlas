import { commanderDamageOf, GAME_TYPES, isGameType, MODES, PLAYER_COUNTS, type GameType } from './game-types'
import { DEFAULT_PLANE_SETS, isPlaneSet, type PlaneSet } from './planes'
import type { CommanderDamage } from './table'

/** What each phone's owner chose in Settings. Kept on that phone only; it is never shared. */

export interface Preferences {
  /** Per mode, the life a new table starts with, where it isn't the mode's own (`lifeOf`). */
  lives: Partial<Record<GameType, number>>
  /** Per mode that has a choice, how commander damage counts, where it isn't the mode's default (`damageOf`). */
  commanderDamage: Partial<Record<GameType, CommanderDamage>>
  /** The mode a new table starts with. */
  gameType: GameType
  /** The number of seats a new table starts with, if its mode takes it; the others have their own. */
  players: number
  /** Turn order balance, a house rule for the modes that have a table for it (Free-for-all). */
  turnOrderBalance: boolean
  /** Who goes first is rolled: with "first?" on the start screen, or at Start. Off, it is picked on the table. */
  rollTurnOrder: boolean
  /** Which way the turns go is rolled once the first player is known. Off, the second player is picked on the table. */
  rollTurnDirection: boolean
  /** The start screen opens on the table of the last game. */
  openLastTable: boolean
  /** The tile border lights up as life, poison or commander damage get dangerous. */
  warnings: boolean
  /** A blue border round the tile of whoever's turn it is (Norman, 2026-12-24). */
  turnBorder: boolean
  /** The time since the game started, on the big button. */
  timer: boolean
  /** No animations, whatever the phone says. */
  reduceMotion: boolean
  /** What the app opens on: the atlas device, or the bar with 4 tabs. */
  home: Home
  /**
   * Whether this phone has an OLED screen, which a still picture can burn into: then the game table is in AMOLED mode. Asked once at
   * first start; null until it was answered, and then AMOLED mode is on, as for "Yes, or not sure".
   */
  oled: boolean | null
  /** The commander's picture from Scryfall on each tile of the game table; never in AMOLED mode, where it would burn in. */
  commanderArt: boolean
  /** A notice in Atlas and Chronicle mentions a possible duplicate (et-30): two players with the same name, two of someone's decks with the same commander. */
  mentionDuplicates: boolean
  /** The pairs mentioned already (`pairKey`), which aren't mentioned again on this phone. */
  mentioned: string[]
  /** Decks marked with the star: on top of Atlas's list, on this phone only (Norman, 2026-12-24). */
  favourites: string[]
  /** The sets Planechase's deck is made from (Settings › Battlefield › Planechase); the Anthology alone at first. */
  planeSets: PlaneSet[]
}

export type Home = 'atlas' | 'tabs'

export const MAX_STARTING_LIFE = 999

export const DEFAULT_PREFERENCES: Preferences = {
  lives: {},
  commanderDamage: {},
  gameType: GAME_TYPES[0],
  players: 4,
  turnOrderBalance: false,
  rollTurnOrder: true,
  rollTurnDirection: true,
  openLastTable: true,
  warnings: true,
  turnBorder: true,
  timer: false,
  reduceMotion: false,
  home: 'atlas',
  oled: null,
  commanderArt: false,
  mentionDuplicates: true,
  mentioned: [],
  favourites: [],
  planeSets: DEFAULT_PLANE_SETS,
}

export const isStartingLife = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_STARTING_LIFE

/** A starting life typed or stepped at the table, made whole and kept from 1 to 999; what isn't a number keeps `current`. */
export const toStartingLife = (value: number, current: number): number =>
  Number.isFinite(value) ? Math.min(MAX_STARTING_LIFE, Math.max(1, Math.round(value))) : current

/** The life a new table of this mode starts with. */
export const lifeOf = (preferences: Preferences, type: GameType): number => preferences.lives[type] ?? MODES[type].life

/** How commander damage counts in a new game of this mode. */
export const damageOf = (preferences: Preferences, type: GameType): CommanderDamage => commanderDamageOf(type, preferences.commanderDamage[type])

/** Per built mode, what is stored and allowed. */
function perMode<Value>(stored: unknown, allows: (value: unknown, type: GameType) => boolean): Partial<Record<GameType, Value>> {
  const saved = typeof stored === 'object' && stored !== null ? (stored as Record<string, unknown>) : {}
  return Object.fromEntries(GAME_TYPES.filter(type => allows(saved[type], type)).map(type => [type, saved[type]]))
}

/** What was stored, with the default for everything that is missing or doesn't make sense. */
export function readPreferences(stored: unknown): Preferences {
  const saved = typeof stored === 'object' && stored !== null ? (stored as Record<string, unknown>) : {}
  const { startingLife, lives, commanderDamage, gameType, players, turnOrderBalance, rollTurnOrder, rollTurnDirection, openLastTable, warnings, turnBorder, timer, reduceMotion, home, oled, commanderArt, mentionDuplicates, mentioned, favourites, planeSets } = saved
  const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback)
  // Until 2026-12-16 one starting life was kept for all modes, 40 meaning each mode's own: it stays for the modes that have 40.
  const before = isStartingLife(startingLife) ? Object.fromEntries(GAME_TYPES.filter(type => MODES[type].life === 40).map(type => [type, startingLife])) : {}
  return {
    lives: lives === undefined ? before : perMode(lives, isStartingLife),
    commanderDamage: perMode(commanderDamage, (value, type) => commanderDamageOf(type, value as CommanderDamage) === value),
    gameType: isGameType(gameType) ? gameType : DEFAULT_PREFERENCES.gameType,
    players: PLAYER_COUNTS.includes(players as number) ? (players as number) : DEFAULT_PREFERENCES.players,
    turnOrderBalance: flag(turnOrderBalance, DEFAULT_PREFERENCES.turnOrderBalance),
    rollTurnOrder: flag(rollTurnOrder, DEFAULT_PREFERENCES.rollTurnOrder),
    rollTurnDirection: flag(rollTurnDirection, DEFAULT_PREFERENCES.rollTurnDirection),
    openLastTable: flag(openLastTable, DEFAULT_PREFERENCES.openLastTable),
    warnings: flag(warnings, DEFAULT_PREFERENCES.warnings),
    turnBorder: flag(turnBorder, DEFAULT_PREFERENCES.turnBorder),
    timer: flag(timer, DEFAULT_PREFERENCES.timer),
    reduceMotion: flag(reduceMotion, DEFAULT_PREFERENCES.reduceMotion),
    home: home === 'atlas' || home === 'tabs' ? home : DEFAULT_PREFERENCES.home,
    oled: typeof oled === 'boolean' ? oled : DEFAULT_PREFERENCES.oled,
    commanderArt: flag(commanderArt, DEFAULT_PREFERENCES.commanderArt),
    mentionDuplicates: flag(mentionDuplicates, DEFAULT_PREFERENCES.mentionDuplicates),
    mentioned: Array.isArray(mentioned) ? mentioned.filter(key => typeof key === 'string') : [],
    favourites: Array.isArray(favourites) ? favourites.filter(id => typeof id === 'string') : [],
    planeSets: Array.isArray(planeSets) && planeSets.every(isPlaneSet) ? [...new Set(planeSets)] : DEFAULT_PLANE_SETS,
  }
}

/** The game table is black and its numbers wander, unless the owner said the phone has no OLED screen. */
export const amoledMode = (preferences: Preferences): boolean => preferences.oled !== false

/** The tiles show their commander's art: switched on, and not in AMOLED mode. */
export const showsArt = (preferences: Preferences): boolean => preferences.commanderArt && !amoledMode(preferences)
