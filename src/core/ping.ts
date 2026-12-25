import { changeStart, QUICK_TAPS, resume, type Running } from './running'
import { fit, sameSide, teamOf, type Table } from './table'
import type { Entry } from './timeline'

/**
 * The ping orb (Norman, 2026-12-25): every opponent loses life at once, and with a drain the player gains some. It is stored as ordinary life changes written at the
 * same moment, so older versions read them; `changeStart` (running.ts) takes them for one change.
 */
type LifeEntry = Extract<Entry, { kind: 'life' }>
const isLoss = (entry: Entry): entry is LifeEntry => entry.kind === 'life' && entry.delta < 0

/** The opponents of `seat` who are still in, by side: its lowest seat, and how many players it has (two in Two-Headed Giant, who share their life). */
function opponentsOf(table: Table, seat: number): { seat: number; players: number }[] {
  return table.seats.flatMap((other, i) => {
    const team = teamOf(table, i)
    return other.out || team[0] !== i || sameSide(table, i, seat) ? [] : [{ seat: i, players: team.length }]
  })
}

/** What a drain of `amount` can give back: the amount once, or for every opponent. The same with one opponent. */
export function gainsOf(table: Table, seat: number, amount: number): number[] {
  const players = opponentsOf(table, seat).reduce((sum, side) => sum + side.players, 0)
  return [...new Set([amount, amount * players])]
}

/** Every opponent of `seat` loses `amount`, a team that much for each of its players, and `seat` gains `gain`. Quick pings are one change, as quick taps are. */
export function ping(running: Running, seat: number, amount: number, gain: number, at: number): Running {
  const { setup, timeline, table } = running
  const hits = opponentsOf(table, seat).flatMap(side => {
    const hit = fit(table, { kind: 'life', seat: side.seat, delta: -amount * side.players, at })
    return hit?.kind === 'life' ? [hit] : []
  })
  const from = changeStart(timeline)
  const before = timeline.slice(from).filter(isLoss)
  const goesOn = gain === 0 && hits.length > 0 && before.length === timeline.length - from && at - (before[0]?.at ?? -Infinity) < QUICK_TAPS
    && before.every(entry => !sameSide(table, entry.seat, seat)) && hits.every(hit => before.some(entry => entry.seat === hit.seat))
  if (goesOn) {
    const both = before.map(entry => ({ ...entry, at, delta: entry.delta + (hits.find(hit => hit.seat === entry.seat)?.delta ?? 0) }))
    return resume(setup, [...timeline.slice(0, from), ...both])
  }
  return resume(setup, [...timeline, ...hits, ...(gain > 0 ? [{ kind: 'life' as const, seat, delta: gain, at }] : [])])
}
