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

/** Adds a change, cut to fit. If it would change nothing, there is no entry and the game stays as it is. */
export function change(running: Running, entry: Entry): Running {
  const next = fit(running.table, entry)
  if (!next) return running
  const table = apply(running.table, next)
  const last = running.timeline.at(-1)
  if (last && 'delta' in last && 'delta' in next && sameNumber(last, next) && next.at - last.at < QUICK_TAPS && Math.abs(last.delta + next.delta) <= 9999) {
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

/** Takes back the latest entry, as often as asked. */
export function undo(running: Running): Running {
  return running.timeline.length === 0 ? running : resume(running.setup, running.timeline.slice(0, -1))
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

/** While the table asks who is second: the two neighbours of the first seat, and the way round each one makes the turns go. */
export function secondChoices(running: Running): Map<number, Direction> {
  const { first, seats } = running.table
  if (!isChoosingSecond(running) || first === null) return new Map()
  const count = seats.length
  return new Map([[(first + 1) % count, 'clockwise'], [(first + count - 1) % count, 'counterclockwise']])
}
