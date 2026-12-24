import type { Entry } from './timeline'

/** How a player's life ran out, only for the line on their gravestone: nothing of it is stored, and it is only as exact as people enter damage. */
export type LastHits = 'trampled' | 'burned' | 'drained'

/** Changes this close together are one hit: quick taps, or a held press. */
const ONE_HIT = 3000
/** What someone else gained this long before or after a hit belongs to it. */
const SAME_MOMENT = 5000
/** One hit of at least this much tramples. */
const BIG = 10
/** This many hits of at most `SMALL` each burn. */
const [MANY, SMALL] = [3, 3]

interface Sum {
  from: number
  to: number
  delta: number
}

/** The life changes of these seats, those close together added up. Commander damage takes life too. */
function sums(entries: Entry[], seats: number[]): Sum[] {
  const found: Sum[] = []
  for (const entry of entries) {
    if ((entry.kind !== 'life' && entry.kind !== 'commander-damage') || !seats.includes(entry.seat)) continue
    const delta = entry.kind === 'life' ? entry.delta : -entry.delta
    const last = found.at(-1)
    if (last && entry.at - last.to <= ONE_HIT) [last.to, last.delta] = [entry.at, last.delta + delta]
    else found.push({ from: entry.at, to: entry.at, delta })
  }
  return found
}

/**
 * Looks back over the turn in which `seat` last went out by life. `drained`: the last hit was gained by someone else, about as much at the same moment; `trampled`: one big hit;
 * `burned`: three or more small ones and nothing bigger. null: none of them, or not out by life. `sides`: teammates share their life (Two-Headed Giant).
 */
export function lastHits(timeline: Entry[], sides: number[], seat: number): LastHits | null {
  const team = sides.flatMap((side, other) => (side === sides[seat] ? [other] : []))
  const end = timeline.findLastIndex(entry => entry.kind === 'knock-out' && team.includes(entry.seat))
  const out = timeline[end]
  if (out?.kind !== 'knock-out' || out.how !== 'life') return null
  const before = timeline.slice(0, end)
  const turn = before.slice(before.findLastIndex(entry => entry.kind === 'next-turn' || entry.kind === 'first') + 1)
  const hits = sums(turn, team).filter(({ delta }) => delta < 0)
  const last = hits.at(-1)
  if (!last) return null
  const others = [...new Set(sides)].filter(side => side !== sides[seat]).map(side => sides.flatMap((one, other) => (one === side ? [other] : [])))
  const gained = others.flatMap(seats => sums(turn, seats)).some(({ from, to, delta }) => delta > 0 && Math.abs(delta + last.delta) <= 1 && from - last.to <= SAME_MOMENT && last.from - to <= SAME_MOMENT)
  if (gained) return 'drained'
  if (hits.some(({ delta }) => -delta >= BIG)) return 'trampled'
  return hits.length >= MANY && hits.every(({ delta }) => -delta <= SMALL) ? 'burned' : null
}
