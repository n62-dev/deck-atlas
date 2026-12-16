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
}

export const isStartingLife = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_STARTING_LIFE

/** What was stored, with the default for everything that is missing or doesn't make sense. */
export function readPreferences(stored: unknown): Preferences {
  const saved = typeof stored === 'object' && stored !== null ? (stored as Record<string, unknown>) : {}
  const { startingLife, gameType, players, turnOrderBalance, openLastTable, warnings, timer, reduceMotion, home } = saved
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
  }
}
