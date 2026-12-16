import { bonusesAt, turnPosition, type Bonus } from './turn-order'
import { COUNTERS, type Counter, type Direction, type Entry, type KnockOutHow, type Marker, type Sky } from './timeline'

/**
 * The game on the table, worked out from its timeline: life, damage, turns and knock-outs. Nothing is kept besides the setup and the
 * entries, so undo takes the last entry away and works the table out again, after a reload as well.
 * Free-for-all and Duel; Two-Headed Giant (shared life, turns by team) comes later in step 5f.
 */

export const POISON_LIMIT = 10
export const COMMANDER_DAMAGE_LIMIT = 21
/** No number grows past this. */
const MOST = 9999

export interface TableSetup {
  startingLife: number
  /** Per seat in clockwise order: 1 commander, or 2 with a partner. */
  commanders: number[]
  /** The house rule is on: a scry and one bonus mana for the players who play later. Off if missing. */
  turnOrderBalance?: boolean
}

/**
 * The setup of a finished game. The number of commanders comes from its timeline and not from the decks, because those can change
 * later, and the game must not change with them.
 */
export function setupOf(startingLife: number, seats: number, timeline: Entry[], turnOrderBalance = false): TableSetup {
  const usesSecond = (seat: number) => timeline.some(entry =>
    (entry.kind === 'commander-damage' && entry.commander === 1 && entry.from === seat)
    || (entry.kind === 'commander-tax' && entry.commander === 1 && entry.seat === seat))
  const commanders = Array.from({ length: seats }, (_, seat) => (usesSecond(seat) ? 2 : 1))
  return { startingLife, commanders, turnOrderBalance }
}

/** How bad it was when someone said "Still in". */
interface Level {
  life: number
  poison: number
  damage: number
}

export interface SeatState {
  /**
   * Can go below 0: what commander damage takes beyond that is remembered, so a correction gives back the right amount. Gaining life
   * forgets it and counts up from 0.
   */
  life: number
  poison: number
  /** `damage[from][commander]`: taken from that commander of the player in seat `from`. */
  damage: number[][]
  /** Per own commander, in mana. */
  tax: number[]
  /** Aids for the table, not saved with the game (`recorded` in timeline.ts). */
  counters: Record<Counter, number>
  ascend: boolean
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
  /** Who is the monarch, and who has the initiative: a seat, or null. Not saved with the game. */
  markers: Record<Marker, number | null>
  /** Day or night for the whole table, or null as long as neither has come up. Not saved with the game. */
  sky: Sky | null
  /** Turn order balance is on, and what of it has been used. */
  balance: boolean
  used: Record<Bonus, boolean>
}

export function startTable({ startingLife, commanders, turnOrderBalance = false }: TableSetup): Table {
  return {
    seats: commanders.map(count => ({
      life: startingLife,
      poison: 0,
      damage: commanders.map(partners => Array<number>(partners).fill(0)),
      tax: Array<number>(count).fill(0),
      counters: Object.fromEntries(COUNTERS.map(counter => [counter, 0])) as Record<Counter, number>,
      ascend: false,
      out: null,
      ignored: null,
    })),
    first: null,
    active: null,
    direction: null,
    turn: 0,
    markers: { monarch: null, initiative: null },
    sky: null,
    balance: turnOrderBalance,
    used: { scry: false, mana: false },
  }
}

/**
 * What turn order balance still gives this player right now. The scry shows in the first round, until their first turn ends; the mana
 * until it is used. Nothing for whoever is out, and nothing until somebody was chosen to go first.
 */
export function bonusesLeft(table: Table, seat: number): Bonus[] {
  const { first, active, direction } = table
  if (!table.balance || first === null || active === null || direction === null || table.seats[seat].out) return []
  const count = table.seats.length
  const mine = turnPosition(seat, first, direction, count)
  const now = turnPosition(active, first, direction, count)
  return bonusesAt(mine, count).filter(bonus => !table.used[bonus] && (bonus === 'mana' || (table.turn === 1 && now <= mine)))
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
function fitted(current: number, delta: number): number {
  return Math.min(Math.max(current + delta, 0), MOST) - current
}

/** The same entry with its delta cut to fit this table, or null if it would change nothing. Used for every entry that comes in. */
export function fit(table: Table, entry: Entry): Entry | null {
  const seat = 'seat' in entry && entry.seat !== null ? table.seats[entry.seat] : undefined
  if ('seat' in entry && entry.seat !== null && !seat) return null
  const sized = (delta: number) => (delta === 0 ? null : { ...entry, delta })

  switch (entry.kind) {
    case 'life':
      return sized(fitted(shownLife(seat!), entry.delta))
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
    case 'scry':
      return bonusesLeft(table, entry.seat).includes('scry') ? entry : null
    case 'bonus-mana':
      return bonusesLeft(table, entry.seat).includes('mana') ? entry : null
    case 'back-in':
      return seat!.out ? entry : null
    case 'still-in':
      return isAsking(seat!) ? entry : null
    case 'counter':
      return sized(fitted(seat!.counters[entry.counter], entry.delta))
    case 'marker':
      return table.markers[entry.marker] === entry.seat ? null : entry
    case 'ascend':
      return seat!.ascend === entry.on ? null : entry
    case 'day-night':
      return table.sky === entry.to ? null : entry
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
export function apply(table: Table, entry: Entry): Table {
  switch (entry.kind) {
    case 'life':
      return changeSeat(table, entry.seat, seat => ({ ...seat, life: shownLife(seat) + entry.delta }))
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
    case 'knock-out': {
      const after = changeSeat(table, entry.seat, seat => ({ ...seat, out: { turn: table.turn, how: entry.how } }))
      return entry.seat === table.active && after.seats.some(seat => !seat.out) ? nextTurn(after) : after
    }
    case 'scry':
      return { ...table, used: { ...table.used, scry: true } }
    case 'bonus-mana':
      return { ...table, used: { ...table.used, mana: true } }
    case 'back-in':
      // Back in with a limit still reached is not asked about again, until it gets worse.
      return changeSeat(table, entry.seat, seat => ({ ...seat, out: null, ignored: levelOf(seat) }))
    case 'still-in':
      return changeSeat(table, entry.seat, seat => ({ ...seat, ignored: levelOf(seat) }))
    case 'counter':
      return changeSeat(table, entry.seat, seat => ({ ...seat, counters: { ...seat.counters, [entry.counter]: seat.counters[entry.counter] + entry.delta } }))
    case 'marker':
      return { ...table, markers: { ...table.markers, [entry.marker]: entry.seat } }
    case 'ascend':
      return changeSeat(table, entry.seat, seat => ({ ...seat, ascend: entry.on }))
    case 'day-night':
      return { ...table, sky: entry.to }
  }
}
