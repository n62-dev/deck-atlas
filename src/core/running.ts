import { apply, fit, hasTeams, startTable, type Table, type TableSetup } from './table'
import type { Direction, Entry } from './timeline'
import { canonical } from './values'

/** Taps on the same side of the same number within this many milliseconds are one change, also for undo. */
export const QUICK_TAPS = 1800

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

/** Whether both change the same number the same way: life, poison, commander damage or tax, or a counter of the same player, up or down. */
function sameNumber(a: Entry, b: Entry): boolean {
  if (!('delta' in a) || !('delta' in b) || Math.sign(a.delta) !== Math.sign(b.delta)) return false
  const [{ at: _a, delta: _x, ...first }, { at: _b, delta: _y, ...second }] = [a, b]
  return canonical(first) === canonical(second)
}

/** What several of can be one change: a ping's life, or the poison and counters of proliferate (actions.ts). */
const COUNTED: Entry['kind'][] = ['life', 'poison', 'counter']

/**
 * Where the change that ends before `end` begins. A ping is one life entry for each opponent and maybe one for the gain, all written at the same moment: one change
 * for Undo and in the menu's list, as are the actions that change several numbers. So are who starts and the direction rolled with it. Every other change is one entry.
 */
export function changeStart(timeline: Entry[], end = timeline.length): number {
  const last = timeline[end - 1]
  let from = end - 1
  if (last && COUNTED.includes(last.kind)) while (from > 0 && COUNTED.includes(timeline[from - 1].kind) && timeline[from - 1].at === last.at) from--
  if (last?.kind === 'first') {
    const before = timeline[from - 1]
    if (before?.kind === 'first' && before.at === last.at && before.seat === last.seat) from--
  }
  return Math.max(from, 0)
}

/** Adds a change, cut to fit. If it would change nothing, there is no entry and the game stays as it is. */
export function change(running: Running, entry: Entry): Running {
  const next = fit(running.table, entry)
  if (!next) return running
  const table = apply(running.table, next)
  const last = running.timeline.at(-1)
  const alone = changeStart(running.timeline) === running.timeline.length - 1 // A tap never joins one of a ping's entries.
  if (last && alone && 'delta' in last && 'delta' in next && sameNumber(last, next) && next.at - last.at < QUICK_TAPS && Math.abs(last.delta + next.delta) <= 9999) {
    return { ...running, timeline: [...running.timeline.slice(0, -1), { ...next, delta: last.delta + next.delta }], table }
  }
  return { ...running, timeline: [...running.timeline, next], table }
}

/**
 * Whether Undo has something to take back. Who goes first, chosen on the start screen, is written at the moment the game started: that is
 * not a change at the table, so Undo leaves it.
 */
export const canUndo = ({ timeline }: Running, startedAt: number): boolean =>
  timeline.some(entry => !(entry.kind === 'first' && entry.at === startedAt))

/**
 * Who goes first and which way the turn goes, in one go: the same two steps as at the table (who starts, then who is second). Without a
 * direction only the first step: the table then asks who is second. Before the game they are written at `at`, the moment it started, so Undo
 * leaves them (`canUndo`); at the table Undo takes both back together (`undo`).
 */
export function chosenFirst(running: Running, seat: number, direction: Direction | null, at: number): Running {
  for (const step of direction ? (['clockwise', direction] as const) : (['clockwise'] as const)) running = change(running, { kind: 'first', seat, direction: step, at })
  return running
}

/**
 * The same game again from the start at `at`, with nothing counted: turn 1, starting life. Who goes first and the direction stay, as the
 * players and seats do; if the table was still asking who is second, it asks again.
 */
export function startedOver(running: Running, at: number): Running {
  const fresh = begin(running.setup)
  const { first, direction } = running.table
  if (first === null || direction === null) return fresh
  return chosenFirst(fresh, first, isChoosingSecond(running) ? null : direction, at)
}

/** Takes back the latest entry, as often as asked. Who starts and the direction rolled with it, written at the same moment, go back together. */
export function undo(running: Running): Running {
  return running.timeline.length === 0 ? running : resume(running.setup, running.timeline.slice(0, changeStart(running.timeline)))
}

/** The turn each entry happened in, for grouping a list of changes. */
export function turnsOf({ setup, timeline }: Running): number[] {
  let table = startTable(setup)
  return timeline.map(entry => {
    const { turn } = table
    table = apply(table, entry)
    return turn
  })
}

/** Right after someone was chosen to go first, the table asks who is second; that fixes the direction. Not with 2 players, nor with teams: they take turns as teams. */
export function isChoosingSecond({ table, timeline }: Running): boolean {
  const firsts = timeline.flatMap((entry, index) => (entry.kind === 'first' ? [{ index, seat: entry.seat }] : []))
  const [last, before] = [firsts.at(-1), firsts.at(-2)]
  return table.seats.length > 2 && !hasTeams(table) && last !== undefined && !timeline.slice(last.index).some(entry => entry.kind === 'next-turn')
    && before?.seat !== last.seat
}

/** What the table asks before the first turn can begin: who goes first, then (if the direction wasn't rolled) who is second; null once both are known. */
export function pickingOf(running: Running): 'first' | 'second' | null {
  if (running.table.active === null) return 'first'
  return isChoosingSecond(running) ? 'second' : null
}

/** While the table asks who is second: the two neighbours of the first seat, and the way round each one makes the turns go. */
export function secondChoices(running: Running): Map<number, Direction> {
  const { first, seats } = running.table
  if (!isChoosingSecond(running) || first === null) return new Map()
  const count = seats.length
  return new Map([[(first + 1) % count, 'clockwise'], [(first + count - 1) % count, 'counterclockwise']])
}

/** Who is second, while the table shows it with an arrow from the first: from the moment both are known until the first player's turn ends. */
export function arrowedSecond(running: Running): number | null {
  const { table } = running
  const { first, direction, turn, active, seats } = table
  if (pickingOf(running) || seats.length < 3 || hasTeams(table) || first === null || direction === null || turn !== 1 || active !== first) return null
  return (first + (direction === 'clockwise' ? 1 : -1) + seats.length) % seats.length
}
