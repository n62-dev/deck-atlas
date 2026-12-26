import { DIRECTIONS, MAX_SEATS } from './records'
import { isFields, oneOf, wholeWithin } from './values'

/**
 * What happens at the table, one entry per change, in order. The table's numbers are worked out from them (table.ts), so undo is
 * taking the last entry away. Seats are indexes in the game's seats, in clockwise order.
 */

export type Direction = (typeof DIRECTIONS)[number]

/** Speed (CR 702.179) and how often the Ring tempted the player (CR 701.54): counters that stop at 4, as nothing happens after. */
export const STEP_COUNTERS = ['speed', 'ring'] as const
/** Counters a player keeps for themselves, besides poison and commander tax. */
export const COUNTERS = ['energy', 'experience', 'treasure', 'rad', ...STEP_COUNTERS] as const
export type Counter = (typeof COUNTERS)[number]
export const LAST_STEP = 4
export const isStepCounter = (counter: Counter): boolean => STEP_COUNTERS.some(step => step === counter)
/** What belongs to one player at a time. */
export const MARKERS = ['monarch', 'initiative'] as const
export type Marker = (typeof MARKERS)[number]
export type Sky = 'day' | 'night'

/**
 * How someone went out: the three limits, or something they or the table decided. A phone whose version doesn't know a reason refuses the whole game, so a new one is
 * only read and shown at first, and offered (`PlayerWindow.svelte`) in a later version, once every phone reads it: `card-says-lose` is at that point.
 */
export const KNOCK_OUT_HOWS = ['life', 'commander-damage', 'poison', 'empty-library', 'gave-up', 'card-says-lose', 'card-effect', 'other'] as const
export type KnockOutHow = (typeof KNOCK_OUT_HOWS)[number]

/** `delta` is what really changed: asking for more than is there gives an entry with less (see `fit` in table.ts). */
export type Entry = { at: number } & (
  | { kind: 'life'; seat: number; delta: number }
  | { kind: 'poison'; seat: number; delta: number }
  /** `seat` took damage from commander number `commander` of the player in seat `from`. It lowers life by the same amount. */
  | { kind: 'commander-damage'; seat: number; from: number; commander: number; delta: number }
  | { kind: 'commander-tax'; seat: number; commander: number; delta: number }
  /** Who goes first and which way the turn goes round. */
  | { kind: 'first'; seat: number; direction: Direction }
  | { kind: 'next-turn' }
  | { kind: 'knock-out'; seat: number; how: KnockOutHow }
  /** Turn order balance: the scry is done, or the bonus mana used. Each once per game, for the player who has it. */
  | { kind: 'scry'; seat: number }
  | { kind: 'bonus-mana'; seat: number }
  /** Out came back in. */
  | { kind: 'back-in'; seat: number }
  /** The answer "Still in" to the question "Out?"; only an aid for the table. */
  | { kind: 'still-in'; seat: number }
  /** Aids for the table that a finished game doesn't keep (`AIDS`). */
  | { kind: 'counter'; seat: number; counter: Counter; delta: number }
  /** `seat` is the player who has the marker from now on, or null: nobody. */
  | { kind: 'marker'; marker: Marker; seat: number | null }
  | { kind: 'ascend'; seat: number; on: boolean }
  /** "Can't lose", for the player and their team. */
  | { kind: 'cant-lose'; seat: number; on: boolean }
  /** For the whole table; null: neither. */
  | { kind: 'day-night'; to: Sky | null }
)
export type Kind = Entry['kind']
/** What a screen asks for: an entry without its time. */
export type Change = Entry extends infer E ? (E extends Entry ? Omit<E, 'at'> : never) : never

const SEAT = wholeWithin(0, MAX_SEATS - 1)
const COMMANDER = wholeWithin(0, 1)
const DELTA = wholeWithin(-9999, 9999)
const NOBODY_OR_SEAT = (value: unknown) => value === null || SEAT(value)

/** The fields of each kind besides `kind` and `at`. */
const SHAPES: Record<Kind, Record<string, (value: unknown) => boolean>> = {
  life: { seat: SEAT, delta: DELTA },
  poison: { seat: SEAT, delta: DELTA },
  'commander-damage': { seat: SEAT, from: SEAT, commander: COMMANDER, delta: DELTA },
  'commander-tax': { seat: SEAT, commander: COMMANDER, delta: DELTA },
  first: { seat: SEAT, direction: oneOf(DIRECTIONS) },
  'next-turn': {},
  'knock-out': { seat: SEAT, how: oneOf(KNOCK_OUT_HOWS) },
  scry: { seat: SEAT },
  'bonus-mana': { seat: SEAT },
  'back-in': { seat: SEAT },
  'still-in': { seat: SEAT },
  counter: { seat: SEAT, counter: oneOf(COUNTERS), delta: DELTA },
  marker: { marker: oneOf(MARKERS), seat: NOBODY_OR_SEAT },
  ascend: { seat: SEAT, on: value => typeof value === 'boolean' },
  'cant-lose': { seat: SEAT, on: value => typeof value === 'boolean' },
  'day-night': { to: value => value === null || value === 'day' || value === 'night' },
}

/** For entries from outside: the store, or another phone's game. */
export function isEntry(value: unknown): value is Entry {
  if (!isFields(value) || typeof value.kind !== 'string' || !Object.hasOwn(SHAPES, value.kind)) return false
  const shape = SHAPES[value.kind as Kind]
  const names = Object.keys(value).filter(name => name !== 'kind' && name !== 'at')
  return wholeWithin(0, Number.MAX_SAFE_INTEGER)(value.at)
    && names.length === Object.keys(shape).length
    && names.every(name => Object.hasOwn(shape, name) && shape[name](value[name]))
}

/** Only an aid while the game runs: "Still in", "Can't lose", and the counters, markers and day or night. They still survive a reload and undo takes them back. */
const AIDS: Kind[] = ['still-in', 'cant-lose', 'counter', 'marker', 'ascend', 'day-night']

/** What a finished game keeps: everything but the aids. */
export function recorded(timeline: Entry[]): Entry[] {
  return timeline.filter(entry => !AIDS.includes(entry.kind))
}
