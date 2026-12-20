import { isFields, oneOf, wholeWithin } from './values'
import { isGameType } from './game-types'
import { COMMANDER_DAMAGE } from './table'
import { isEntry } from './timeline'
import { isBalance } from './turn-order'
import {
  DIRECTIONS, GROUP_ID, MAX_SEATS, WINNING_MOVE_TYPES, type DeckRecord, type GameRecord, type GroupRecord, type PlayerRecord,
} from './records'

/** The fields of each kind of record: which values are allowed, and the default. */

/** The most turns a game can record. */
export const MAX_TURNS = 999
/** The longest description of a deck. */
export const MAX_DESCRIPTION = 300

export interface Records {
  players: PlayerRecord
  decks: DeckRecord
  games: GameRecord
  group: GroupRecord
}
export type Kind = keyof Records

interface Field<Value> {
  allows: (value: unknown) => boolean
  /** Used when the field is missing. Without it, the record needs a value. */
  empty?: Value
  /** Two versions are joined with this, entry by entry, instead of the winning one being taken whole. */
  join?(mine: Value, theirs: Value): Value
}
type FieldsOf<K extends Kind> = { [Name in Exclude<keyof Records[K], 'id'>]: Field<Records[K][Name]> }

const textUpTo = (max: number) => (value: unknown) => typeof value === 'string' && value.length <= max
const filled = (max: number) => (value: unknown) => textUpTo(max)(value) && (value as string).trim() !== ''
const nothingOr = (allows: (value: unknown) => boolean) => (value: unknown) => value === null || allows(value)
const isYesOrNo = (value: unknown) => typeof value === 'boolean'
export const isTime = wholeWithin(0, Number.MAX_SAFE_INTEGER)
const idOf = (kind: Kind) => (value: unknown) => typeof value === 'string' && kindOf(value) === kind

const FIELDS: { [K in Kind]: FieldsOf<K> } = {
  players: {
    name: { allows: filled(40) },
    createdAt: { allows: isTime, empty: 0 },
    phones: { allows: isPhones, empty: {}, join: joinPhones },
    deletedAt: { allows: nothingOr(isTime), empty: null },
    mergedInto: { allows: nothingOr(idOf('players')), empty: null },
  },
  decks: {
    player: { allows: idOf('players') },
    // Empty only on a deck deleted for good without games, which is wiped; the forms ask for one.
    commander: { allows: value => value === '' || filled(120)(value) },
    secondCommander: { allows: textUpTo(120), empty: '' },
    label: { allows: textUpTo(40), empty: '' },
    bracket: { allows: nothingOr(wholeWithin(1, 5)), empty: null },
    mix: { allows: nothingOr(isMix), empty: null },
    deckUrl: { allows: isWebLinkOrEmpty, empty: '' },
    // Decks stored or shared before et-40 have none.
    description: { allows: textUpTo(MAX_DESCRIPTION), empty: '' },
    deletedAt: { allows: nothingOr(isTime), empty: null },
    goneAt: { allows: nothingOr(isTime), empty: null },
    mergedInto: { allows: nothingOr(idOf('decks')), empty: null },
  },
  games: {
    result: { allows: isResult },
    playedAt: { allows: isTime },
    note: { allows: textUpTo(2000), empty: '' },
    winningMove: { allows: textUpTo(200), empty: '' },
    winningMoveType: { allows: nothingOr(oneOf(WINNING_MOVE_TYPES)), empty: null },
    endedAt: { allows: nothingOr(isTime), empty: null },
    turns: { allows: nothingOr(wholeWithin(1, MAX_TURNS)), empty: null },
    startingLife: { allows: nothingOr(wholeWithin(1, 9999)), empty: null },
    planechase: { allows: nothingOr(isYesOrNo), empty: null },
    turnOrderBalance: { allows: nothingOr(isYesOrNo), empty: null },
    bonuses: { allows: nothingOr(value => isBalance(value, MAX_SEATS)), empty: null },
    commanderDamage: { allows: nothingOr(oneOf(COMMANDER_DAMAGE)), empty: null },
    timeline: { allows: nothingOr(value => Array.isArray(value) && value.every(isEntry)), empty: null },
    deletedAt: { allows: nothingOr(isTime), empty: null },
    // Only the admin's device sets this and `deletedAt` on a game (src/core/replay.ts).
    goneAt: { allows: nothingOr(isTime), empty: null },
  },
  group: {
    name: { allows: filled(40) },
  },
}

/** A record's id says what it is: `players/…`, `decks/…`, `games/…`, or `group/this`, the only one of its kind. */
export function kindOf(id: string): Kind | null {
  if (id === GROUP_ID) return 'group'
  const kind = id.match(/^(players|decks|games)\/./)?.[1]
  return (kind as Kind | undefined) ?? null
}

export function fieldsOf(kind: Kind): [name: string, field: Field<unknown>][] {
  return Object.entries(FIELDS[kind])
}

export function allows(kind: Kind, field: string, value: unknown): boolean {
  return fieldsOf(kind).some(([name, { allows }]) => name === field && allows(value))
}

function isMix(value: unknown): boolean {
  if (!isFields(value) || Object.keys(value).length !== 4) return false
  const shares = [value.aggro, value.control, value.combo, value.midrange]
  return shares.every(wholeWithin(0, 100))
    && shares.reduce<number>((sum, share) => sum + (share as number), 0) === 100
}

/** The most answers to "Who are you?" a player may have, taken back or not. */
const MAX_PHONES = 200

function isPhones(value: unknown): boolean {
  if (!isFields(value)) return false
  const entries = Object.entries(value)
  return entries.length <= MAX_PHONES && entries.every(([id, standing]) => id.length > 0 && id.length <= 40 && typeof standing === 'boolean')
}

/**
 * The entries of both, by answer. Each phone writes only its own, so the versions can't disagree, except that one has heard that the answer
 * was taken back: then it stays taken back. Sorted, so that the same entries are always stored the same.
 */
export function joinPhones(mine: Record<string, boolean>, theirs: Record<string, boolean>): Record<string, boolean> {
  const ids = [...new Set([...Object.keys(mine), ...Object.keys(theirs)])].sort()
  return Object.fromEntries(ids.map(id => [id, (mine[id] ?? true) && (theirs[id] ?? true)]))
}

/** Seats point at players and decks, and winners and the first seat at the seats. A game has a winning side or a draw, never neither. */
function isResult(value: unknown): boolean {
  if (!isFields(value) || Object.keys(value).length !== 5) return false
  const { type, seats, winners, firstSeat, direction } = value
  if (!Array.isArray(seats) || seats.length < 2 || seats.length > MAX_SEATS || !seats.every(isSeat)) return false
  const sides = new Set(seats.map(seat => seat.side))
  return isGameType(type) && sides.size > 1
    && Array.isArray(winners) && winners.length > 0 && winners.every((side, index) => sides.has(side) && (index === 0 || winners[index - 1] < side))
    && nothingOr(wholeWithin(0, seats.length - 1))(firstSeat) && nothingOr(oneOf(DIRECTIONS))(direction)
}

function isSeat(value: unknown): boolean {
  return isFields(value) && Object.keys(value).length === 3
    && idOf('players')(value.player) && idOf('decks')(value.deck) && wholeWithin(0, MAX_SEATS - 1)(value.side)
}

/** The app shows it as a link, so nothing but a web address. */
function isWebLinkOrEmpty(value: unknown): boolean {
  return value === '' || (typeof value === 'string' && /^https?:\/\/\S+$/.test(value))
}
