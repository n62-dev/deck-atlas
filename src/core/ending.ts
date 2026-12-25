import { MAX_TURNS } from './fields'
import { WINNING_MOVE_TYPES } from './records'
import type { Running } from './running'
import { apply, sameSide, startTable, teamOf, unitOf } from './table'
import { emperorsOf, isDecided, isOpen, winnersNow } from './winning'
import { isFields, oneOf, wholeWithin } from './values'

/**
 * The end of a game: who has won, final places and a few facts, all worked out from the table and its timeline. What the people at the
 * table decide at the end (the winners, the winning move, a description) is an `Ending`; it is kept with the running game until Done.
 * Every seat is a side, or a team wins, draws and goes out as one; in Emperor a team stands and falls with its emperor.
 */

export type WinningMoveType = (typeof WINNING_MOVE_TYPES)[number]

export interface Ending {
  /** Seats, lowest first. One side won, or two seats in Star; several drew (`isDraw` in winning.ts). */
  winners: number[]
  /** The table ended it by itself, after the latest entry, which "Back to game" takes back as well. Otherwise someone said so. */
  byTable: boolean
  endedAt: number
  /** Can be corrected here. */
  turns: number
  move: string
  moveType: WinningMoveType | null
  note: string
}

export const MOVE_LENGTH = 200
export const NOTE_LENGTH = 2000

/** For an ending that was kept on the phone: it must make sense for a game with `seats` seats. */
export function isEnding(value: unknown, seats: number): value is Ending {
  if (!isFields(value) || Object.keys(value).length !== 7) return false
  const { winners, byTable, endedAt, turns, move, moveType, note } = value
  return Array.isArray(winners) && winners.length > 0 && winners.every((seat, i) => wholeWithin(0, seats - 1)(seat) && (i === 0 || winners[i - 1] < seat))
    && typeof byTable === 'boolean' && wholeWithin(0, Number.MAX_SAFE_INTEGER)(endedAt) && wholeWithin(1, MAX_TURNS)(turns)
    && typeof move === 'string' && move.length <= MOVE_LENGTH && (moveType === null || oneOf(WINNING_MOVE_TYPES)(moveType))
    && typeof note === 'string' && note.length <= NOTE_LENGTH
}

/**
 * Who has won without anyone saying so, or null while the game goes on (`winnersNow`), also while the table is still asking somebody "Out?"
 * who could change it: they may go out too. With nobody left, everyone who went out since the turn was last ended with the button draws,
 * because a board wipe is tapped one player at a time. Whoever went out before did not draw. A team draws as one.
 */
export function wonBy({ table, timeline }: Running): number[] | null {
  if (!isDecided(table) || isOpen(table)) return null
  const won = winnersNow(table)
  if (won.length > 0) return won
  const since = timeline.findLastIndex(entry => entry.kind === 'next-turn')
  return table.seats.flatMap((_, seat) => (lastOut(table, timeline, standsFor(table, seat)) > since ? [seat] : []))
}

/** Whose being out counts for this seat: in Emperor their emperor's, otherwise their own. */
export const standsFor = (table: Running['table'], seat: number): number =>
  table.win === 'emperor' ? (emperorsOf(table.sides).find(emperor => sameSide(table, emperor, seat)) ?? seat) : seat

/**
 * The turn in which the game ended, at least 1. A draw that the table found ended in the turn its first player went out: a board wipe is
 * tapped one player at a time, and going out on one's own turn may have passed the turn in between.
 */
export function endedIn({ table }: Running, winners: number[]): number {
  const outs = winners.flatMap(seat => table.seats[seat].out?.turn ?? [])
  return turnsWithin(outs.length === winners.length ? Math.min(...outs) : table.turn)
}

/** A number of turns a game can record: from 1 to 999. */
export const turnsWithin = (turns: number): number => Math.min(Math.max(turns, 1), MAX_TURNS)

/** When the seat, or its teammate who went out with it, last went out: an index in the timeline, or -1. */
const lastOut = (table: Running['table'], timeline: Running['timeline'], seat: number): number =>
  timeline.findLastIndex(entry => entry.kind === 'knock-out' && unitOf(table, entry.seat).includes(seat))

/** What the last knock-out says for certain about the winning move. 0 life can be anything, so it stays open. */
export function moveTypeOf({ timeline }: Running): WinningMoveType | null {
  const how = timeline.findLast(entry => entry.kind === 'knock-out')?.how
  return how === 'poison' || how === 'commander-damage' || how === 'empty-library' || how === 'gave-up' ? how : null
}

export interface Place {
  seat: number
  /** 1 for the winners, who share it in a draw. */
  place: number
  shared: boolean
  won: boolean
}

/**
 * The first to go out is last. Whoever was still in when someone won shares second place. Best first, in seat order within a place. A team
 * has one place for all of its players, in Emperor its emperor's.
 */
export function placesOf({ table, timeline }: Running, winners: number[]): Place[] {
  const rank = (seat: number) => (winners.includes(seat) ? Infinity : table.seats[seat].out ? lastOut(table, timeline, seat) : Number.MAX_SAFE_INTEGER)
  const ranks = table.seats.map((_, seat) => rank(standsFor(table, seat)))
  // One seat per side stands for it, so teammates don't push each other down.
  const sides = table.seats.flatMap((_, seat) => (teamOf(table, seat)[0] === seat ? [seat] : []))
  return ranks
    .map((own, seat) => ({
      seat,
      place: 1 + sides.filter(side => ranks[side] > own).length,
      shared: sides.filter(side => ranks[side] === own).length > 1,
      won: winners.includes(seat),
    }))
    .sort((a, b) => a.place - b.place || a.seat - b.seat)
}

/** The facts worth telling, each only when there is something to tell; a screen puts them in words. */
export interface Facts {
  /** The longest turn, if it took a minute or more. */
  longestTurn: { seat: number; ms: number } | null
  /** The most that one change took off a player's life, if it was `BIG_HIT` or more. */
  biggestHit: { seat: number; amount: number } | null
  /** The commander (of the player in seat `from`) that dealt the most commander damage in all. */
  mostDamage: { from: number; commander: number; total: number } | null
}

export const LONG_TURN = 60_000
export const BIG_HIT = 5

export function factsOf({ setup, timeline, table }: Running, endedAt: number): Facts {
  let longestTurn: Facts['longestTurn'] = null
  let biggestHit: Facts['biggestHit'] = null

  // A turn ends when the seat or the turn number changes; the last one ends with the game.
  let replay = startTable(setup)
  let since = endedAt
  const close = (until: number, seat: number | null) => {
    if (seat !== null && until - since >= LONG_TURN && until - since > (longestTurn?.ms ?? 0)) longestTurn = { seat, ms: until - since }
    since = until
  }
  for (const entry of timeline) {
    const before = replay
    replay = apply(replay, entry)
    if (replay.active !== before.active || replay.turn !== before.turn) close(entry.at, before.active)
    if (entry.kind === 'life' || entry.kind === 'commander-damage') {
      const loss = entry.kind === 'life' ? -entry.delta : entry.delta
      if (loss >= BIG_HIT && loss > (biggestHit?.amount ?? 0)) biggestHit = { seat: entry.seat, amount: loss }
    }
  }
  close(endedAt, replay.active)

  // With a team total every teammate holds the team's damage, so it counts once per team.
  const takers = table.seats.filter((_, seat) => table.commanderDamage !== 'team' || teamOf(table, seat)[0] === seat)
  const dealt = table.seats.flatMap((owner, from) => owner.tax.map((_, commander) => ({ from, commander, total: takers.reduce((sum, seat) => sum + (seat.damage[from]?.[commander] ?? 0), 0) })))
  const mostDamage = dealt.reduce<Facts['mostDamage']>((best, next) => (next.total > (best?.total ?? 0) ? next : best), null)
  return { longestTurn, biggestHit, mostDamage }
}
