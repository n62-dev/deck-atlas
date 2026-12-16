import { isStartType, TYPES, type StartType } from './game-types'

/** What each phone's owner chose in Settings. Kept on that phone only; it is never shared. */

export interface Preferences {
  /** The life a new table starts with. */
  startingLife: number
  /** The type of game a new table starts with. */
  gameType: StartType
  /** The number of seats a new Free-for-all starts with; the other types have their own. */
  players: number
  /** Turn order balance, a house rule for Free-for-all: the 3rd player scries and the last one has a mana. */
  turnOrderBalance: boolean
  /** The start screen opens on the table of the last game. */
  openLastTable: boolean
  /** The tile border lights up as life, poison or commander damage get dangerous. */
  warnings: boolean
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
}

export type Home = 'atlas' | 'tabs'

export const MAX_STARTING_LIFE = 999

export const DEFAULT_PREFERENCES: Preferences = {
  startingLife: 40,
  gameType: 'free-for-all',
  players: 4,
  turnOrderBalance: false,
  openLastTable: true,
  warnings: true,
  timer: false,
  reduceMotion: false,
  home: 'atlas',
  oled: null,
  commanderArt: false,
}

export const isStartingLife = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_STARTING_LIFE

/** What was stored, with the default for everything that is missing or doesn't make sense. */
export function readPreferences(stored: unknown): Preferences {
  const saved = typeof stored === 'object' && stored !== null ? (stored as Record<string, unknown>) : {}
  const { startingLife, gameType, players, turnOrderBalance, openLastTable, warnings, timer, reduceMotion, home, oled, commanderArt } = saved
  const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback)
  return {
    startingLife: isStartingLife(startingLife) ? startingLife : DEFAULT_PREFERENCES.startingLife,
    gameType: isStartType(gameType) ? gameType : DEFAULT_PREFERENCES.gameType,
    players: TYPES['free-for-all'].counts.includes(players as number) ? (players as number) : DEFAULT_PREFERENCES.players,
    turnOrderBalance: flag(turnOrderBalance, DEFAULT_PREFERENCES.turnOrderBalance),
    openLastTable: flag(openLastTable, DEFAULT_PREFERENCES.openLastTable),
    warnings: flag(warnings, DEFAULT_PREFERENCES.warnings),
    timer: flag(timer, DEFAULT_PREFERENCES.timer),
    reduceMotion: flag(reduceMotion, DEFAULT_PREFERENCES.reduceMotion),
    home: home === 'atlas' || home === 'tabs' ? home : DEFAULT_PREFERENCES.home,
    oled: typeof oled === 'boolean' ? oled : DEFAULT_PREFERENCES.oled,
    commanderArt: flag(commanderArt, DEFAULT_PREFERENCES.commanderArt),
  }
}

/** The game table is black and its numbers wander, unless the owner said the phone has no OLED screen. */
export const amoledMode = (preferences: Preferences): boolean => preferences.oled !== false

/** The tiles show their commander's art: switched on, and not in AMOLED mode. */
export const showsArt = (preferences: Preferences): boolean => preferences.commanderArt && !amoledMode(preferences)
