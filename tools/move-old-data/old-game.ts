import { isFields, type Fields } from '../../src/core/values'
import { newId, type FindId, type OldKind } from './old-ids'
import { text, time } from './old-values'
import type { CountedGame, CountedSeat } from './old-standings'

const FORMATS = ['ffa', 'duel', '2hg', 'emperor', 'star', 'archenemy', 'other']

/** A game from an old backup: what the old standings need, and the whole of it as `raw`. */
export interface OldGame extends CountedGame {
  id: string
  raw: Fields
}

export function readOldGame(raw: Fields, id: string, findPlayer: FindId, findDeck: FindId): OldGame | null {
  if (!Array.isArray(raw.seats) || raw.seats.length < 2 || raw.seats.length > 8) return null

  const seats = raw.seats.map((value): CountedSeat => {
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
