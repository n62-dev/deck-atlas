import type { Direction, Entry, KnockOutHow } from './timeline'

/**
 * The game on the table, worked out from its timeline: life, damage, turns and knock-outs. Nothing is kept besides the setup and the
 * entries, so undo takes the last entry away and works the table out again, after a reload as well.
 * Free-for-all and Duel; Two-Headed Giant (shared life, turns by team) comes with step 5f.
 */

export const POISON_LIMIT = 10
export const COMMANDER_DAMAGE_LIMIT = 21
/** No number grows past this. */
const MOST = 9999

export interface TableSetup {
  startingLife: number
  /** Per seat in clockwise order: 1 commander, or 2 with a partner. */
  commanders: number[]
}

/** How bad it was when someone said "Still in". */
interface Level {
  life: number
  poison: number
  damage: number
}

export interface SeatState {
  /** Can go below 0: what commander damage takes beyond that is remembered, so a correction gives back the right amount. */
  life: number
  poison: number
  /** `damage[from][commander]`: taken from that commander of the player in seat `from`. */
  damage: number[][]
  /** Per own commander, in mana. */
  tax: number[]
  out: { turn: number; how: KnockOutHow } | null
  /** Set by "Still in": no question until it gets worse, or after a recovery. */
  ignored: Level | null
}

export interface Table {
  seats: SeatState[]
  /** Null until someone is chosen. */
  first: number | null
  active: number | null
  direction: Direction | null
  /** 0 until someone is chosen, then 1, and one more whenever the turn comes round to `first`. */
  turn: number
}

export function startTable({ startingLife, commanders }: TableSetup): Table {
  return {
    seats: commanders.map(count => ({
      life: startingLife,
      poison: 0,
      damage: commanders.map(partners => Array<number>(partners).fill(0)),
      tax: Array<number>(count).fill(0),
      out: null,
      ignored: null,
    })),
    first: null,
    active: null,
    direction: null,
    turn: 0,
  }
}

/** The life to show: it stops at 0. */
export const shownLife = (seat: SeatState): number => Math.max(0, seat.life)

/** The most taken from any single commander; 21 of it is lethal. */
export const worstDamage = (seat: SeatState): number => Math.max(0, ...seat.damage.flat())

const levelOf = (seat: SeatState): Level => ({ life: seat.life, poison: seat.poison, damage: worstDamage(seat) })

/** The limits this seat has reached; knocking out for one of them gives it as the reason. */
export function limitsReached(seat: SeatState): KnockOutHow[] {
  return [
    ...(seat.life <= 0 ? ['life' as const] : []),
    ...(worstDamage(seat) >= COMMANDER_DAMAGE_LIMIT ? ['commander-damage' as const] : []),
    ...(seat.poison >= POISON_LIMIT ? ['poison' as const] : []),
  ]
}

/** Whether the table should ask "Out?": a limit is reached, and not ignored, or worse than when it was. */
export function isAsking(seat: SeatState): boolean {
  const { ignored } = seat
  if (seat.out) return false
  const level = levelOf(seat)
  return limitsReached(seat).some(limit =>
    !ignored
    || (limit === 'life' && level.life < ignored.life)
    || (limit === 'poison' && level.poison > ignored.poison)
    || (limit === 'commander-damage' && level.damage > ignored.damage))
}

/** A change cut down to what really happens: nothing goes below 0 or past the most, and life stops at 0. */
function fitted(current: number, delta: number, least = 0): number {
  return Math.min(Math.max(current + delta, least), MOST) - current
}

/** The same entry with its delta cut to fit this table, or null if it would change nothing. Used for every entry that comes in. */
export function fit(table: Table, entry: Entry): Entry | null {
  const seat = 'seat' in entry ? table.seats[entry.seat] : undefined
  if ('seat' in entry && !seat) return null
  const sized = (delta: number) => (delta === 0 ? null : { ...entry, delta })

  switch (entry.kind) {
    case 'life':
      return sized(fitted(seat!.life, entry.delta, Math.min(0, seat!.life)))
    case 'poison':
      return sized(fitted(seat!.poison, entry.delta))
    case 'commander-damage': {
      const current = seat!.damage[entry.from]?.[entry.commander]
      return entry.from === entry.seat || current === undefined ? null : sized(fitted(current, entry.delta))
    }
    case 'commander-tax': {
      const current = seat!.tax[entry.commander]
      return current === undefined ? null : sized(fitted(current, entry.delta))
    }
    case 'first':
      return entry
    case 'next-turn':
      return table.active !== null && table.seats.some(other => !other.out) ? entry : null
    case 'knock-out':
      return seat!.out ? null : entry
    case 'back-in':
      return seat!.out ? entry : null
    case 'still-in':
      return isAsking(seat!) ? entry : null
  }
}

/** Back under every limit: what was ignored doesn't count any more. */
const settled = (seat: SeatState): SeatState => (seat.ignored && limitsReached(seat).length === 0 ? { ...seat, ignored: null } : seat)

function changeSeat(table: Table, index: number, change: (seat: SeatState) => SeatState): Table {
  return { ...table, seats: table.seats.map((seat, i) => (i === index ? settled(change(seat)) : seat)) }
}

/** The next seat in the direction that is still in. Passing the first seat, also while it is out, starts a new turn. */
function nextTurn(table: Table): Table {
  const count = table.seats.length
  const step = table.direction === 'counterclockwise' ? -1 : 1
  let active = table.active!
  let turn = table.turn
  for (let tried = 0; tried < count; tried++) {
    active = (active + step + count) % count
    if (active === table.first) turn++
    if (!table.seats[active].out) break
  }
  return { ...table, active, turn }
}

/** Takes over an entry that `fit` let through. */
function apply(table: Table, entry: Entry): Table {
  switch (entry.kind) {
    case 'life':
      return changeSeat(table, entry.seat, seat => ({ ...seat, life: seat.life + entry.delta }))
    case 'poison':
      return changeSeat(table, entry.seat, seat => ({ ...seat, poison: seat.poison + entry.delta }))
    case 'commander-damage':
      return changeSeat(table, entry.seat, seat => ({
        ...seat,
        life: seat.life - entry.delta,
        damage: seat.damage.map((row, from) => (from === entry.from ? row.map((hit, i) => (i === entry.commander ? hit + entry.delta : hit)) : row)),
      }))
    case 'commander-tax':
      return changeSeat(table, entry.seat, seat => ({ ...seat, tax: seat.tax.map((tax, i) => (i === entry.commander ? tax + entry.delta : tax)) }))
    case 'first':
      return { ...table, first: entry.seat, active: entry.seat, direction: entry.direction, turn: 1 }
    case 'next-turn':
      return nextTurn(table)
    case 'knock-out':
      return changeSeat(table, entry.seat, seat => ({ ...seat, out: { turn: table.turn, how: entry.how } }))
    case 'back-in':
      // Back in with a limit still reached is not asked about again, until it gets worse.
      return changeSeat(table, entry.seat, seat => ({ ...seat, out: null, ignored: levelOf(seat) }))
    case 'still-in':
      return changeSeat(table, entry.seat, seat => ({ ...seat, ignored: levelOf(seat) }))
  }
}

/** A game that is running: what it started with, what happened, and the table that comes out of it. */
export interface Running {
  setup: TableSetup
  timeline: Entry[]
  table: Table
}

/** Works the table out from the entries, as after a reload. Entries that don't fit are left out. */
export function resume(setup: TableSetup, timeline: Entry[]): Running {
  let table = startTable(setup)
  const kept: Entry[] = []
  for (const entry of timeline) {
    const next = fit(table, entry)
    if (!next) continue
    table = apply(table, next)
    kept.push(next)
  }
  return { setup, timeline: kept, table }
}

export const begin = (setup: TableSetup): Running => resume(setup, [])

/** Adds a change, cut to fit. If it would change nothing, there is no entry and the game stays as it is. */
export function change(running: Running, entry: Entry): Running {
  const next = fit(running.table, entry)
  return next ? { ...running, timeline: [...running.timeline, next], table: apply(running.table, next) } : running
}

/** Takes back the latest entry, as often as asked. */
export function undo(running: Running): Running {
  return running.timeline.length === 0 ? running : resume(running.setup, running.timeline.slice(0, -1))
}
