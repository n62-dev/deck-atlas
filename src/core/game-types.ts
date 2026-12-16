import type { GameType } from './records'

/** The types of game the table can be started with, and what each one needs. The others are listed in the design but can't be started. */

export interface TypeInfo {
  label: string
  /** How many players it takes. */
  counts: number[]
  /** The starting life a new table gets. */
  life: number
  text: string
}

/** A type that can be started. */
export type StartType = GameType

export const TYPES: Record<StartType, TypeInfo> = {
  'free-for-all': { label: 'Free-for-all', counts: [3, 4, 5, 6], life: 40, text: '3 to 6 players' },
  duel: { label: 'Duel', counts: [2], life: 40, text: '2 players' },
  'two-headed-giant': { label: 'Two-Headed Giant', counts: [4], life: 60, text: '4 players, each team shares 60 life' },
}
export const START_TYPES = Object.keys(TYPES) as StartType[]
export const isStartType = (value: unknown): value is StartType => typeof value === 'string' && Object.hasOwn(TYPES, value)

/** Every number of players the start screen offers, whatever the type. */
export const PLAYER_COUNTS = [2, 3, 4, 5, 6]

/** Settings keeps 40 as "the usual life of the type", so a type with another one starts with its own. */
export const STANDARD_LIFE = 40
export const lifeFor = (type: StartType, wanted: number): number => (wanted === STANDARD_LIFE ? TYPES[type].life : wanted)

/** The type for this number of players: 2 are a duel, and a duel with more is a free-for-all. The rest stays. */
export function typeFor(type: StartType, count: number): StartType {
  if (count === 2) return 'duel'
  return type === 'duel' ? 'free-for-all' : type
}

/** The number of players a table of this type opens with: the one asked for if it fits, otherwise 4 or the first that does. */
export function countFor(type: StartType, wanted: number): number {
  const { counts } = TYPES[type]
  return counts.includes(wanted) ? wanted : counts.includes(4) ? 4 : counts[0]
}

/** Turn order balance is a house rule for Free-for-all only. */
export const hasBalance = (type: StartType, wanted: boolean): boolean => wanted && type === 'free-for-all'

/** Whether a table of this type can have this many players: two are a duel, and Two-Headed Giant is four, two teams of two. */
export const canHave = (type: StartType, count: number): boolean => type !== 'two-headed-giant' || count === 4
