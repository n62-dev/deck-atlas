import { newId, type FindId, type OldKind } from './old-ids'
import { isFields, text, time, type Fields } from './old-values'

const FORMATS = ['ffa', 'duel', '2hg', 'emperor', 'star', 'archenemy', 'other']

export interface OldSeat {
  player: string | null
  /** null: no deck, or one that isn't in the Atlas and only has a label. */
  deck: string | null
  label: string
  borrowed: boolean
  /** Whose deck it was, for a borrowed one that isn't in the Atlas. */
  ownerPlayer: string | null
}

/**
 * A game from an old backup, with the parts the standings need. This is not how the app stores games: that isn't
 * settled yet. Until then `raw` keeps the whole old game, such as notes, turns and the Verified mark.
 */
export interface OldGame {
  id: string
  format: string
  playedAt: number
  finished: boolean
  deletedAt: number | null
  /** Seat numbers from 0. */
  winners: number[]
  draw: boolean
  seats: OldSeat[]
  raw: Fields
}

export function readOldGame(raw: Fields, id: string, findPlayer: FindId, findDeck: FindId): OldGame | null {
  if (!Array.isArray(raw.seats) || raw.seats.length < 2 || raw.seats.length > 8) return null

  const seats = raw.seats.map((value): OldSeat => {
    const seat = isFields(value) ? value : {}
    return {
      player: refer('players', seat.player, seat.pa, findPlayer),
      deck: refer('decks', seat.deck, seat.da, findDeck),
      label: text(seat.label, 40),
      borrowed: seat.borrowed === true,
      ownerPlayer: refer('players', seat.ownerPlayer, null, findPlayer),
    }
  })
  const winners = Array.isArray(raw.winners) ? raw.winners.filter(winner => Number.isInteger(winner) && winner in seats) : []
  return {
    id,
    format: FORMATS.find(format => format === raw.format) ?? 'ffa',
    playedAt: time(raw.startedAt) ?? time(raw.createdAt) ?? 0,
    finished: raw.status === 'done',
    deletedAt: time(raw.deletedAt),
    winners: [...new Set(winners)],
    draw: raw.draw === true,
    seats,
    raw,
  }
}

/** Some games name players and decks that are gone for good. They keep an id, so their games still count together. */
function refer(kind: OldKind, id: unknown, area: unknown, find: FindId): string | null {
  if (typeof id !== 'string' || !id) return null
  return find(id, area) ?? newId(kind, typeof area === 'string' ? area : '', id)
}
