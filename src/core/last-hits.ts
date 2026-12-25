import type { Running } from './running'
import { apply, sameSide, startTable, type Table } from './table'
import type { Entry } from './timeline'

/** How a player's life ran out, only for the line on their gravestone: nothing of it is stored, and it is only as exact as people enter damage. `devoured`: a big hit that someone gained. */
export type LastHits = 'trampled' | 'burned' | 'drained' | 'devoured'

/** Changes this close together are one hit: quick taps, or a held press. */
const ONE_HIT = 3000
/** One hit of at least this much tramples, or devours if someone gained it. */
const BIG = 10
/** This many hits of at most `SMALL` each burn. */
const [MANY, SMALL] = [3, 3]

/** The life changes of this side, those close together added up. Commander damage takes life too. */
function sums(entries: Entry[], sides: number[], side: number): number[] {
  const found: { to: number; delta: number }[] = []
  for (const entry of entries) {
    if ((entry.kind !== 'life' && entry.kind !== 'commander-damage') || sides[entry.seat] !== side) continue
    const delta = entry.kind === 'life' ? entry.delta : -entry.delta
    const last = found.at(-1)
    if (last && entry.at - last.to <= ONE_HIT) [last.to, last.delta] = [entry.at, last.delta + delta]
    else found.push({ to: entry.at, delta })
  }
  return found.map(({ delta }) => delta)
}

const gainsIn = (entries: Entry[], sides: number[], side: number) => sums(entries, sides, side).filter(delta => delta > 0)
const hitsIn = (entries: Entry[], sides: number[], side: number) => sums(entries, sides, side).filter(delta => delta < 0).map(delta => -delta)

/**
 * The turn in which the entry at `index` happened: its entries from the first to the last, and the table before and after them. Not told by `next-turn` alone: a
 * knock-out on one's own turn passes the turn, too.
 */
function turnAround({ setup, timeline }: Running, index: number): { from: number; entries: Entry[]; before: Table; after: Table } {
  const tables = [startTable(setup)]
  for (const entry of timeline) tables.push(apply(tables.at(-1)!, entry))
  const same = (other: number) => tables[other].turn === tables[index].turn && tables[other].active === tables[index].active
  let [from, to] = [index, index + 1]
  while (from > 0 && same(from - 1)) from--
  while (to < timeline.length && same(to)) to++
  return { from, entries: timeline.slice(from, to), before: tables[from], after: tables[to] }
}

/**
 * What each lost to a drain of the whole table by `gainer` that took `last` from `victim`, or null. All of this has to hold, exactly:
 * - every other side still in when the turn began lost the same amount in one hit of that turn. A side that is at 0 now may have lost less in its last hit: there was no
 *   more to take; below 0 (commander damage, "Can't lose", "Still in") nothing was cut, so it says what it lost. One that went out in that turn by something else doesn't count;
 * - `gainer` gained, in that turn, what they lost together, or that amount once for each of them.
 */
function tableDrain(gained: number[], losers: { victim: boolean; hits: number[]; atZero: boolean; out: boolean }[]): number | null {
  for (const amount of new Set(losers.flatMap(({ hits }) => hits))) {
    const lost: number[] = []
    const all = losers.every(({ victim, hits, atZero, out }) => {
      const last = hits.at(-1) ?? 0
      const took = (victim ? last === amount : hits.includes(amount)) ? amount : atZero && last > 0 && last < amount ? last : null
      if (took !== null) lost.push(took)
      return took !== null || (out && !victim)
    })
    const together = lost.reduce((sum, took) => sum + took, 0)
    if (all && (gained.includes(together) || gained.includes(amount * lost.length))) return amount
  }
  return null
}

/**
 * Looks back over the turn in which `seat` last went out by life. `drained`: someone else gained, at any time in that turn, also after the knock-out, about as much as the
 * last hit took (1 more or less), or as much as the whole table lost (`tableDrain`); `devoured`: the same with 10 or more, or a hit
 * to 0 while someone gained 10 or more; `trampled`: one big hit; `burned`: three or more
 * small ones and nothing bigger. null: none of them, or not out by life. Teammates share their life (Two-Headed Giant).
 */
export function lastHits(running: Running, seat: number): LastHits | null {
  const { timeline, table } = running
  /** Who shares their life: in Emperor nobody does. */
  const sides = table.apart ? table.sides.map((_, other) => other) : table.sides
  const mine = sides[seat]
  const end = timeline.findLastIndex(entry => entry.kind === 'knock-out' && sides[entry.seat] === mine)
  const out = timeline[end]
  if (out?.kind !== 'knock-out' || out.how !== 'life') return null
  const { from, entries, before, after } = turnAround(running, end)
  const taken = hitsIn(entries.slice(0, end - from), sides, mine)
  const last = taken.at(-1)
  if (last === undefined) return null

  const stateOf = (table: Table, side: number) => table.seats[sides.indexOf(side)]
  const others = [...new Set(sides)].filter(side => side !== mine && !(table.apart && sameSide(table, side, seat)) && !stateOf(before, side).out)
  const loser = (side: number) => ({
    victim: side === mine, hits: side === mine ? taken : hitsIn(entries, sides, side), atZero: stateOf(after, side).life === 0, out: stateOf(after, side).out !== null,
  })
  for (const gainer of others) {
    const gained = gainsIn(entries, sides, gainer)
    const amount = gained.some(gain => Math.abs(gain - last) <= 1) ? last : tableDrain(gained, [mine, ...others.filter(side => side !== gainer)].map(loser))
    if (amount !== null) return amount >= BIG ? 'devoured' : 'drained'
  }
  // A big hit on someone with little left: the table took only that, but the gain says how big it was (lifelink; Norman, 2026-12-24).
  // Below 0 nothing was cut, so the hit itself says how big it was.
  if (stateOf(after, mine).life === 0 && others.some(side => gainsIn(entries, sides, side).some(gain => gain >= BIG && gain > last))) return 'devoured'
  if (taken.some(hit => hit >= BIG)) return 'trampled'
  return taken.length >= MANY && taken.every(hit => hit <= SMALL) ? 'burned' : null
}
