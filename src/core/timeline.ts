import { DIRECTIONS } from './records'
import { isFields } from './values'

/**
 * What happens at the table, one entry per change, in order. The table's numbers are worked out from them (table.ts), so undo is
 * taking the last entry away. Seats are indexes in the game's seats, in clockwise order.
 */

export type Direction = (typeof DIRECTIONS)[number]

/** How someone went out: the three limits, or something they or the table decided. */
export const KNOCK_OUT_HOWS = ['life', 'commander-damage', 'poison', 'empty-library', 'gave-up', 'card-effect', 'other'] as const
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
  /** Out came back in. */
  | { kind: 'back-in'; seat: number }
  /** The answer "Still in" to the question "Out?"; only an aid for the table. */
  | { kind: 'still-in'; seat: number }
)
export type Kind = Entry['kind']

const whole = (min: number, max: number) => (value: unknown) => Number.isInteger(value) && (value as number) >= min && (value as number) <= max
const oneOf = (known: readonly string[]) => (value: unknown) => known.some(one => one === value)

const SEAT = whole(0, 7)
const COMMANDER = whole(0, 1)
const DELTA = whole(-9999, 9999)

/** The fields of each kind besides `kind` and `at`. */
const SHAPES: Record<Kind, Record<string, (value: unknown) => boolean>> = {
  life: { seat: SEAT, delta: DELTA },
  poison: { seat: SEAT, delta: DELTA },
  'commander-damage': { seat: SEAT, from: SEAT, commander: COMMANDER, delta: DELTA },
  'commander-tax': { seat: SEAT, commander: COMMANDER, delta: DELTA },
  first: { seat: SEAT, direction: oneOf(DIRECTIONS) },
  'next-turn': {},
  'knock-out': { seat: SEAT, how: oneOf(KNOCK_OUT_HOWS) },
  'back-in': { seat: SEAT },
  'still-in': { seat: SEAT },
}

/** For entries from outside: the store, or another phone's game. */
export function isEntry(value: unknown): value is Entry {
  if (!isFields(value) || typeof value.kind !== 'string' || !Object.hasOwn(SHAPES, value.kind)) return false
  const shape = SHAPES[value.kind as Kind]
  const names = Object.keys(value).filter(name => name !== 'kind' && name !== 'at')
  return whole(0, Number.MAX_SAFE_INTEGER)(value.at)
    && names.length === Object.keys(shape).length
    && names.every(name => Object.hasOwn(shape, name) && shape[name](value[name]))
}

/** What a finished game keeps. "Still in" is left out; nobody needs it afterwards. */
export function recorded(timeline: Entry[]): Entry[] {
  return timeline.filter(entry => entry.kind !== 'still-in')
}
