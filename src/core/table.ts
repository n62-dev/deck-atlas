import { BONUSES, turnPosition, type Balance, type Bonus } from './turn-order'
import { COUNTERS, type Counter, type Direction, type Entry, type KnockOutHow, type Marker, type Sky } from './timeline'

/**
 * The game on the table, worked out from its timeline: life, damage, turns and knock-outs. Nothing is kept besides the setup and the
 * entries, so undo takes the last entry away and works the table out again, after a reload as well.
 * Every seat is a side of its own, or teammates share a side (Two-Headed Giant): they share life and poison, take their turn together and
 * go out together. This file reads only the setup, never the mode or its rules (game-types.ts): a game keeps what it was played with.
 */

export const POISON_LIMIT = 10
export const COMMANDER_DAMAGE_LIMIT = 21
/** No number grows past this. */
const MOST = 9999

/** How commander damage counts: per player, as a team's total (teammates share what each commander dealt them), or not at all. */
export const COMMANDER_DAMAGE = ['player', 'team', 'off'] as const
export type CommanderDamage = (typeof COMMANDER_DAMAGE)[number]

/** The timeline entries that use up what turn order balance gave. */
type BonusEntry = 'scry' | 'bonus-mana'

export interface TableSetup {
  startingLife: number
  /** Per seat in clockwise order: 1 commander, or 2 with a partner. */
  commanders: number[]
  /** Per seat, its side: teammates have the same one. Every seat has its own if missing. */
  sides?: number[]
  /** Turn order balance: what each place in the turn order gets, the first player at 0. None if missing. */
  bonuses?: Balance
  /** Poison that knocks out a seat, or a team that shares it. 10 if missing. */
  poisonLimit?: number
  /** Per player if missing. */
  commanderDamage?: CommanderDamage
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
  /** What gaining life forgot below 0. A correction of commander damage gives back that much less: 3 life, 5 damage, +1, the 5 taken back: 4. */
  forgiven: number
  poison: number
  /** Poison that knocks this player out: 10, or 15 for a team in Two-Headed Giant. */
  poisonLimit: number
  /** `damage[from][commander]`: taken from that commander of the player in seat `from`. */
  damage: number[][]
  /** Per own commander, in mana. */
  tax: number[]
  /** Aids for the table, not saved with the game (`recorded` in timeline.ts). */
  counters: Record<Counter, number>
  ascend: boolean
  /** The turn order balance entries this player made: the scry done, the mana used. */
  used: BonusEntry[]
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
  /** Per seat, its side; teammates (Two-Headed Giant) have the same one. */
  sides: number[]
  /** Turn order balance by place in the turn order; empty if it is off. */
  balance: Balance
  commanderDamage: CommanderDamage
}

export function startTable({
  startingLife, commanders, sides = commanders.map((_, seat) => seat), bonuses = [], poisonLimit = POISON_LIMIT, commanderDamage = 'player',
}: TableSetup): Table {
  return {
    seats: commanders.map(count => ({
      life: startingLife,
      forgiven: 0,
      poison: 0,
      poisonLimit,
      damage: commanders.map(partners => Array<number>(partners).fill(0)),
      tax: Array<number>(count).fill(0),
      counters: Object.fromEntries(COUNTERS.map(counter => [counter, 0])) as Record<Counter, number>,
      ascend: false,
      used: [],
      out: null,
      ignored: null,
    })),
    first: null,
    active: null,
    direction: null,
    turn: 0,
    markers: { monarch: null, initiative: null },
    sky: null,
    sides,
    balance: bonuses,
    commanderDamage,
  }
}

/** The seats on the same side as this one, itself included, lowest first. Just itself unless the game has teams. */
export const teamOf = (table: Pick<Table, 'sides'>, seat: number): number[] =>
  table.sides.flatMap((side, other) => (side === table.sides[seat] ? [other] : []))

export const sameSide = (table: Pick<Table, 'sides'>, a: number, b: number): boolean => table.sides[a] === table.sides[b]

/** Two-Headed Giant: some seats share a side. */
export const hasTeams = (table: Pick<Table, 'sides'>): boolean => new Set(table.sides).size < table.sides.length

/** Whose turn it is: the active player and their teammate. */
export const isActive = (table: Table, seat: number): boolean => table.active !== null && sameSide(table, table.active, seat)

/** What turn order balance gives this player, by their place in the turn order; null until somebody was chosen to go first. */
export function bonusOf(table: Table, seat: number): Bonus | null {
  const { first, direction } = table
  if (first === null || direction === null) return null
  return table.balance[turnPosition(seat, first, direction, table.seats.length)] ?? null
}

/**
 * What turn order balance still gives this player right now, as a button. The scry shows in the first round, until their first turn
 * ends; the mana until it is used. Nothing for whoever is out, and nothing until somebody was chosen to go first.
 */
export function bonusesLeft(table: Table, seat: number): Bonus[] {
  const bonus = bonusOf(table, seat)
  const { first, active, direction } = table
  if (bonus === null || first === null || active === null || direction === null || table.seats[seat].out) return []
  const { entry, firstTurn } = BONUSES[bonus]
  if (entry === null || table.seats[seat].used.includes(entry)) return []
  const count = table.seats.length
  const later = turnPosition(active, first, direction, count) <= turnPosition(seat, first, direction, count)
  return !firstTurn || (table.turn === 1 && later) ? [bonus] : []
}

/** The life to show: it stops at 0. */
export const shownLife = (seat: SeatState): number => Math.max(0, seat.life)

/** The most taken from any single commander; 21 of it is lethal. */
export const worstDamage = (seat: SeatState): number => Math.max(0, ...seat.damage.flat())

const levelOf = (seat: SeatState): Level => ({ life: seat.life, poison: seat.poison, damage: worstDamage(seat) })

/**
 * The limits this seat has reached; knocking out for one of them gives it as the reason. The most telling comes first, for "Out": a commander's
 * 21st point that also took the last life is a commander-damage kill, and 0 life alone can be anything.
 */
export function limitsReached(seat: SeatState): KnockOutHow[] {
  return [
    ...(seat.poison >= seat.poisonLimit ? ['poison' as const] : []),
    ...(worstDamage(seat) >= COMMANDER_DAMAGE_LIMIT ? ['commander-damage' as const] : []),
    ...(seat.life <= 0 ? ['life' as const] : []),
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
      const none = table.commanderDamage === 'off' || sameSide(table, entry.from, entry.seat)
      return none || current === undefined ? null : sized(fitted(current, entry.delta))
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
    case 'bonus-mana':
      return bonusesLeft(table, entry.seat).some(bonus => BONUSES[bonus].entry === entry.kind) ? entry : null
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

function changeSeats(table: Table, indexes: number[], change: (seat: SeatState, index: number) => SeatState): Table {
  return { ...table, seats: table.seats.map((seat, i) => (indexes.includes(i) ? settled(change(seat, i)) : seat)) }
}

const changeSeat = (table: Table, index: number, change: (seat: SeatState, index: number) => SeatState): Table => changeSeats(table, [index], change)
/** For what a team shares: life, poison, and being out. Only the seat itself unless the game has teams. */
const changeTeam = (table: Table, index: number, change: (seat: SeatState, index: number) => SeatState): Table => changeSeats(table, teamOf(table, index), change)

/** The next seat in the direction that is still in. Passing the first seat, also while it is out, starts a new turn. */
function nextSeat(table: Table): Table {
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

/** Two-Headed Giant: the other team, whose lowest seat is the one that counts as active. The turn counts up when it passes the team that started. */
function nextTeam(table: Table): Table {
  const sides = [...new Set(table.sides)]
  const here = sides.indexOf(table.sides[table.active!])
  let turn = table.turn
  for (let tried = 1; tried <= sides.length; tried++) {
    const side = sides[(here + tried) % sides.length]
    if (side === table.sides[table.first!]) turn++
    const active = table.sides.findIndex((other, seat) => other === side && !table.seats[seat].out)
    if (active >= 0) return { ...table, active, turn }
  }
  return table
}

const nextTurn = (table: Table): Table => (hasTeams(table) ? nextTeam(table) : nextSeat(table))

/** Takes over an entry that `fit` let through. */
export function apply(table: Table, entry: Entry): Table {
  switch (entry.kind) {
    case 'life':
      return changeTeam(table, entry.seat, seat => ({ ...seat, life: shownLife(seat) + entry.delta, forgiven: seat.forgiven + shownLife(seat) - seat.life }))
    case 'poison':
      return changeTeam(table, entry.seat, seat => ({ ...seat, poison: seat.poison + entry.delta }))
    case 'commander-damage':
      // The life it takes is the team's. The damage is the player's own, or with a team total the team's. A correction gives back less
      // by what gaining life already forgave.
      return changeTeam(table, entry.seat, (seat, i) => {
        const kept = Math.min(seat.forgiven, Math.max(0, -entry.delta))
        return {
          ...seat,
          life: seat.life - entry.delta - kept,
          forgiven: seat.forgiven - kept,
          damage: i !== entry.seat && table.commanderDamage !== 'team' ? seat.damage : seat.damage.map((row, from) => (from === entry.from ? row.map((hit, c) => (c === entry.commander ? hit + entry.delta : hit)) : row)),
        }
      })
    case 'commander-tax':
      return changeSeat(table, entry.seat, seat => ({ ...seat, tax: seat.tax.map((tax, i) => (i === entry.commander ? tax + entry.delta : tax)) }))
    case 'first':
      return { ...table, first: entry.seat, active: entry.seat, direction: entry.direction, turn: 1 }
    case 'next-turn':
      return nextTurn(table)
    case 'knock-out': {
      // Out on their own turn passes it on, but only while more than one side is left: otherwise the game ended in this turn.
      const after = changeTeam(table, entry.seat, seat => ({ ...seat, out: { turn: table.turn, how: entry.how } }))
      const left = new Set(after.sides.filter((_, seat) => !after.seats[seat].out))
      return table.active !== null && sameSide(table, table.active, entry.seat) && left.size > 1 ? nextTurn(after) : after
    }
    case 'scry':
    case 'bonus-mana':
      return changeSeat(table, entry.seat, seat => ({ ...seat, used: [...seat.used, entry.kind as BonusEntry] }))
    case 'back-in':
      // Back in with a limit still reached is not asked about again, until it gets worse.
      return changeTeam(table, entry.seat, seat => ({ ...seat, out: null, ignored: levelOf(seat) }))
    case 'still-in':
      return changeTeam(table, entry.seat, seat => ({ ...seat, ignored: levelOf(seat) }))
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
