import { isFields, numberIn } from './old-values'
import type { DeckRecord, PlayerRecord } from './records'

/** The fields of each kind of record: which values are allowed, since other phones can send anything, and the default. */

export interface Records {
  players: PlayerRecord
  decks: DeckRecord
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
const isTime = within(0, Number.MAX_SAFE_INTEGER)
const idOf = (kind: Kind) => (value: unknown) => typeof value === 'string' && kindOf(value) === kind

const FIELDS: { [K in Kind]: FieldsOf<K> } = {
  players: {
    name: { allows: filled(40) },
    createdAt: { allows: isTime, empty: 0 },
    deletedAt: { allows: nothingOr(isTime), empty: null },
    mergedInto: { allows: nothingOr(idOf('players')), empty: null },
    extra: { allows: isFields, empty: {} },
  },
  decks: {
    player: { allows: idOf('players') },
    commander: { allows: filled(120) },
    label: { allows: textUpTo(40), empty: '' },
    theme: { allows: textUpTo(60), empty: '' },
    bracket: { allows: nothingOr(within(1, 5)), empty: null },
    colors: { allows: value => typeof value === 'string' && /^W?U?B?R?G?$/.test(value), empty: '' },
    manaCost: { allows: textUpTo(80), empty: '' },
    typeLine: { allows: textUpTo(100), empty: '' },
    mix: { allows: isMix, empty: { aggro: 0, control: 0, combo: 0, midrange: 100 } },
    gamePlan: { allows: value => typeof value === 'string', empty: '' },
    keyCards: { allows: value => Array.isArray(value) && value.every(textUpTo(80)), empty: [] },
    stats: { allows: isStats, empty: { lands: null, creatures: null, instantsSorceries: null, avgManaValue: null } },
    artist: { allows: textUpTo(80), empty: '' },
    deckUrl: { allows: isWebLinkOrEmpty, empty: '' },
    deletedAt: { allows: nothingOr(isTime), empty: null },
    mergedInto: { allows: nothingOr(idOf('decks')), empty: null },
    extra: { allows: isFields, empty: {} },
  },
}

/** A record's id says what it is: `decks/…`, or `old/decks/…` for an imported one. */
export function kindOf(id: string): Kind | null {
  const kind = id.match(/^(?:old\/)?(players|decks)\/./)?.[1]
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
  return shares.every(share => Number.isInteger(share) && within(0, 100)(share))
    && shares.reduce<number>((sum, share) => sum + (share as number), 0) === 100
}

function isStats(value: unknown): boolean {
  return isFields(value) && Object.keys(value).length === 4
    && [value.lands, value.creatures, value.instantsSorceries].every(nothingOr(within(0, 99)))
    && nothingOr(within(0, 20))(value.avgManaValue)
}

/** The app shows it as a link, so nothing but a web address. */
function isWebLinkOrEmpty(value: unknown): boolean {
  return value === '' || (typeof value === 'string' && /^https?:\/\/\S+$/.test(value))
}
