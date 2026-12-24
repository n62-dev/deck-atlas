import { deckTwice, ownersFor, type DeckOwner } from './game-decks'
import { eveningOf } from './evening'
import { MAX_PLAYERS, typeFor } from './game-types'
import { listed, mergeFinder } from './merged-into'
import type { DeckRecord, GameRecord, GameResult, PlayerRecord } from './records'

/** A game that was played without the app, added by the admin afterwards (Norman, 2026-12-24). See "Adding a game afterwards" in docs/chronicle-design.md. */

/** One line of the form; a line without a player is left out. */
export interface AddedSeat {
  player: string
  deck: string
  won: boolean
}

export interface AddedGame {
  /** The evening, as a date field gives it: "2026-12-19". */
  day: string
  seats: AddedSeat[]
  note: string
}

export const EMPTY_SEAT: AddedSeat = { player: '', deck: '', won: false }
export const MOST_SEATS = MAX_PLAYERS

/** A day as a date field has it, by the phone's clock. */
export const dayText = (date: Date): string =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-')

/** The evening it is now: until 6 in the morning still yesterday's. */
export const tonight = (now: number): string => dayText(eveningOf(now))

/** What `create` saves, or null while something is missing: a day that isn't to come, 2 players or more, each once and with a deck of their own seat, and a winner (several are a draw). */
export function addedGame({ day, seats, note }: AddedGame, now: number): { result: GameResult; playedAt: number; note: string } | null {
  const [year, month, date] = day.split('-').map(Number)
  const evening = new Date(year, month - 1, date, 20)
  const played = seats.filter(seat => seat.player)
  const winners = played.flatMap((seat, side) => (seat.won ? [side] : []))
  if (!day || Number.isNaN(evening.getTime()) || day > tonight(now)) return null
  if (played.length < 2 || !winners.length || played.some(seat => !seat.deck) || new Set(played.map(seat => seat.player)).size < played.length) return null
  if (deckTwice(played.map(seat => seat.deck))) return null
  return {
    result: {
      type: typeFor('free-for-all', played.length),
      seats: played.map(({ player, deck }, side) => ({ player, deck, side })),
      winners,
      firstSeat: null,
      direction: null,
    },
    // 20:00 that evening, as nobody is asked for the time; not later than now.
    playedAt: Math.min(evening.getTime(), now),
    note: note.trim(),
  }
}

export interface AddChoices {
  /** Everyone, by name, with the deck they played last ('' if none) and the decks they can have. */
  players: { id: string; name: string; last: string; owners: DeckOwner[] }[]
}

export function addChoices(players: PlayerRecord[], decks: DeckRecord[], games: GameRecord[]): AddChoices {
  const [personOf, deckOf] = [mergeFinder(players), mergeFinder(decks)]
  const there = new Set(listed(decks).map(deck => deck.id))
  const last = new Map<string, string>()
  for (const { result } of games.filter(game => game.deletedAt === null).sort((a, b) => a.playedAt - b.playedAt)) {
    for (const seat of result.seats) if (there.has(deckOf(seat.deck))) last.set(personOf(seat.player), deckOf(seat.deck))
  }
  return {
    players: listed(players)
      .map(({ id, name }) => ({ id, name, last: last.get(id) ?? '', owners: ownersFor(id, null, players, decks) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  }
}
