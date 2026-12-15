import { isFields, numberIn } from './values'
import {
  DIRECTIONS, GAME_TYPES, WINNING_MOVE_TYPES, type DeckRecord, type GameRecord, type PlayerRecord,
} from './records'

/** The fields of each kind of record: which values are allowed, since other phones can send anything, and the default. */

export interface Records {
  players: PlayerRecord
  decks: DeckRecord
  games: GameRecord
}
export type Kind = keyof Records

interface Field<Value> {
  allows: (value: unknown) => boolean
  /** Used when no change sets the field. Without it, the record isn't shown until a change does. */
  empty?: Value
}
type FieldsOf<K extends Kind> = { [Name in Exclude<keyof Records[K], 'id'>]: Field<Records[K][Name]> }

const textUpTo = (max: number) => (value: unknown) => typeof value === 'string' && value.length <= max
const filled = (max: number) => (value: unknown) => textUpTo(max)(value) && value !== ''
const within = (min: number, max: number) => (value: unknown) => numberIn(value, min, max) !== null
const nothingOr = (allows: (value: unknown) => boolean) => (value: unknown) => value === null || allows(value)
const wholeWithin = (min: number, max: number) => (value: unknown) => Number.isInteger(value) && within(min, max)(value)
const oneOf = (known: readonly string[]) => (value: unknown) => known.some(one => one === value)
const isYesOrNo = (value: unknown) => typeof value === 'boolean'
const isTime = within(0, Number.MAX_SAFE_INTEGER)
const idOf = (kind: Kind) => (value: unknown) => typeof value === 'string' && kindOf(value) === kind

const FIELDS: { [K in Kind]: FieldsOf<K> } = {
  players: {
    name: { allows: filled(40) },
    createdAt: { allows: isTime, empty: 0 },
    deletedAt: { allows: nothingOr(isTime), empty: null },
    mergedInto: { allows: nothingOr(idOf('players')), empty: null },
  },
  decks: {
    player: { allows: idOf('players') },
    commander: { allows: filled(120) },
    secondCommander: { allows: textUpTo(120), empty: '' },
    label: { allows: textUpTo(40), empty: '' },
    bracket: { allows: nothingOr(within(1, 5)), empty: null },
    colors: { allows: value => typeof value === 'string' && /^W?U?B?R?G?$/.test(value), empty: '' },
    mix: { allows: nothingOr(isMix), empty: null },
    artist: { allows: textUpTo(80), empty: '' },
    deckUrl: { allows: isWebLinkOrEmpty, empty: '' },
    deletedAt: { allows: nothingOr(isTime), empty: null },
    mergedInto: { allows: nothingOr(idOf('decks')), empty: null },
  },
  games: {
    result: { allows: isResult },
    playedAt: { allows: isTime },
    note: { allows: textUpTo(2000), empty: '' },
    winningMove: { allows: textUpTo(200), empty: '' },
    winningMoveType: { allows: nothingOr(oneOf(WINNING_MOVE_TYPES)), empty: null },
    endedAt: { allows: nothingOr(isTime), empty: null },
    turns: { allows: nothingOr(wholeWithin(1, 999)), empty: null },
    startingLife: { allows: nothingOr(wholeWithin(1, 9999)), empty: null },
    planechase: { allows: nothingOr(isYesOrNo), empty: null },
    turnOrderBalance: { allows: nothingOr(isYesOrNo), empty: null },
    timeline: { allows: nothingOr(value => Array.isArray(value) && value.every(isFields)), empty: null },
    deletedAt: { allows: nothingOr(isTime), empty: null },
  },
}

/** A record's id says what it is: `players/…`, `decks/…` or `games/…`. */
export function kindOf(id: string): Kind | null {
  const kind = id.match(/^(players|decks|games)\/./)?.[1]
  return (kind as Kind | undefined) ?? null
}

export function fieldsOf(kind: Kind): [name: string, field: Field<unknown>][] {
  return Object.entries(FIELDS[kind])
}

export function allows(record: string, field: string, value: unknown): boolean {
  const kind = kindOf(record)
  return kind !== null && fieldsOf(kind).some(([name, { allows }]) => name === field && allows(value))
}

function isMix(value: unknown): boolean {
  if (!isFields(value) || Object.keys(value).length !== 4) return false
  const shares = [value.aggro, value.control, value.combo, value.midrange]
  return shares.every(wholeWithin(0, 100))
    && shares.reduce<number>((sum, share) => sum + (share as number), 0) === 100
}

/** Seats point at players and decks, and winners and the first seat at the seats. */
function isResult(value: unknown): boolean {
  if (!isFields(value) || Object.keys(value).length !== 5) return false
  const { type, seats, winners, firstSeat, direction } = value
  if (!Array.isArray(seats) || seats.length < 2 || seats.length > 8 || !seats.every(isSeat)) return false
  const sides = new Set(seats.map(seat => seat.side))
  return oneOf(GAME_TYPES)(type) && sides.size > 1
    && Array.isArray(winners) && winners.every((side, index) => sides.has(side) && (index === 0 || winners[index - 1] < side))
    && nothingOr(wholeWithin(0, seats.length - 1))(firstSeat) && nothingOr(oneOf(DIRECTIONS))(direction)
}

function isSeat(value: unknown): boolean {
  return isFields(value) && Object.keys(value).length === 3
    && nothingOr(idOf('players'))(value.player) && nothingOr(idOf('decks'))(value.deck) && wholeWithin(0, 7)(value.side)
}

/** The app shows it as a link, so nothing but a web address. */
function isWebLinkOrEmpty(value: unknown): boolean {
  return value === '' || (typeof value === 'string' && /^https?:\/\/\S+$/.test(value))
}
