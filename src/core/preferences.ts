/** What each phone's owner chose in Settings. Kept on that phone only; it is never shared. */

export interface Preferences {
  /** The life a new table starts with. */
  startingLife: number
  /** The number of seats a new table starts with. */
  players: number
  /** The start screen opens on the table of the last game. */
  openLastTable: boolean
  /** The tile border lights up as life, poison or commander damage get dangerous. */
  warnings: boolean
  /** The time since the game started, on the big button. */
  timer: boolean
  /** No animations, whatever the phone says. */
  reduceMotion: boolean
}

/** The table is built for these so far (step 5f adds the others). */
export const PLAYER_COUNTS = [3, 4]
export const MAX_STARTING_LIFE = 999

export const DEFAULT_PREFERENCES: Preferences = {
  startingLife: 40,
  players: 4,
  openLastTable: true,
  warnings: true,
  timer: false,
  reduceMotion: false,
}

export const isStartingLife = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_STARTING_LIFE

/** What was stored, with the default for everything that is missing or doesn't make sense. */
export function readPreferences(stored: unknown): Preferences {
  const saved = typeof stored === 'object' && stored !== null ? (stored as Record<string, unknown>) : {}
  const { startingLife, players, openLastTable, warnings, timer, reduceMotion } = saved
  const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback)
  return {
    startingLife: isStartingLife(startingLife) ? startingLife : DEFAULT_PREFERENCES.startingLife,
    players: PLAYER_COUNTS.includes(players as number) ? (players as number) : DEFAULT_PREFERENCES.players,
    openLastTable: flag(openLastTable, DEFAULT_PREFERENCES.openLastTable),
    warnings: flag(warnings, DEFAULT_PREFERENCES.warnings),
    timer: flag(timer, DEFAULT_PREFERENCES.timer),
    reduceMotion: flag(reduceMotion, DEFAULT_PREFERENCES.reduceMotion),
  }
}
