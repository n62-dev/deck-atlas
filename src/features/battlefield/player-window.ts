import { COUNTERS, isStepCounter, STEP_COUNTERS, type Change, type Counter } from '../../core/timeline'
import type { SeatState } from '../../core/table'

/**
 * The numbers the player window changes. A tap adds `stepOf` (tax goes up by 2, everything else by 1); holding opens the correction.
 * Each is one kind of timeline entry; what a player can't have below 0 is cut in the rules (`fit` in core/table.ts).
 */

export type Target =
  | { kind: 'damage'; from: number; commander: number }
  | { kind: 'poison' }
  | { kind: 'tax'; commander: number }
  | { kind: 'counter'; counter: Counter }

const targetOf = (counter: Counter): Target => ({ kind: 'counter', counter })
/** The counters in the order they are shown; speed and the Ring come after poison and tax. */
export const COUNTER_TARGETS: Target[] = COUNTERS.filter(counter => !isStepCounter(counter)).map(targetOf)
export const STEP_TARGETS: Target[] = STEP_COUNTERS.map(targetOf)

/** What the Ring does, one more with each time it tempts the player (CR 701.54c). */
export const RING_STEPS = ['Legendary; can’t be blocked by greater power', 'Attacks: draw, then discard', 'Blocked: the blocker is sacrificed', 'Hits a player: each opponent loses 3']

export const stepOf = (target: Target): number => (target.kind === 'tax' ? 2 : 1)

/** What the target is now, for this player. */
export function valueOf(target: Target, seat: SeatState): number {
  switch (target.kind) {
    case 'damage': return seat.damage[target.from]?.[target.commander] ?? 0
    case 'poison': return seat.poison
    case 'tax': return seat.tax[target.commander] ?? 0
    case 'counter': return seat.counters[target.counter]
  }
}

/** The change of `delta` to this target of the player in `seat`, without its time. */
export function entryFor(target: Target, seat: number, delta: number): Change {
  switch (target.kind) {
    case 'damage': return { kind: 'commander-damage', seat, from: target.from, commander: target.commander, delta }
    case 'poison': return { kind: 'poison', seat, delta }
    case 'tax': return { kind: 'commander-tax', seat, commander: target.commander, delta }
    case 'counter': return { kind: 'counter', seat, counter: target.counter, delta }
  }
}

/** The pages of Actions (`PlayerActions.svelte`); how someone is out, and whether they won, are asked by the window itself. */
export const ACTION_PAGES = ['actions', 'set', 'halve', 'swap', 'target', 'random'] as const
export type ActionPage = (typeof ACTION_PAGES)[number]
