import { deckName } from './deck-names'
import { placesOf } from './ending'
import { eveningOf } from './evening'
import { setupOf } from './game-types'
import { mergeFinder } from './merged-into'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'
import { resume } from './running'
import type { KnockOutHow } from './timeline'
import { isDrawn } from './winning'

/** What a game's page shows. See "A game's page" in docs/chronicle-design.md and mockups/chronicle-pages.js (tap a game). */

export interface GameSeat {
  /** The player and the deck, or those they were merged into, with their names. */
  player: string
  name: string
  deck: string
  deckName: string
  /** The deck's owner by name if someone else played it; empty for one's own deck. */
  borrowedFrom: string
  /** On a side that won or drew. */
  won: boolean
  /** The final place in a live game, shared by a team and by those who drew; null in a game from the old page. */
  place: number | null
  /** When and how they went out, in a live game. */
  out: { turn: number; how: KnockOutHow } | null
}

export interface GamePage {
  game: GameRecord
  /** The day its night began (`eveningOf`). */
  evening: Date
  draw: boolean
  /** A live game, played in Battlefield, has a timeline and so places; a game from the old page doesn't. */
  live: boolean
  /** In a live game by place; in one from the old page the winners first, otherwise as they sat. */
  seats: GameSeat[]
}

/** The page of the game with this id; null if this phone doesn't have it, or it was deleted. */
export function gamePage(id: string, players: PlayerRecord[], decks: DeckRecord[], games: GameRecord[]): GamePage | null {
  const game = games.find(other => other.id === id)
  if (!game || game.deletedAt !== null) return null
  const [personOf, deckOf] = [mergeFinder(players), mergeFinder(decks)]
  const nameOf = (player: string) => players.find(other => other.id === player)?.name ?? ''
  const { seats, winners } = game.result
  const won = seats.flatMap((seat, index) => (winners.includes(seat.side) ? [index] : []))

  const running = game.timeline ? resume(setupOf(game), game.timeline) : null
  const places = running ? placesOf(running, won) : null
  const order = places ? places.map(place => place.seat) : [...won, ...seats.flatMap((_, index) => (won.includes(index) ? [] : [index]))]

  return {
    game,
    evening: eveningOf(game.playedAt),
    draw: isDrawn(game.result),
    live: running !== null,
    seats: order.map(index => {
      const [player, deck] = [personOf(seats[index].player), deckOf(seats[index].deck)]
      const record = decks.find(other => other.id === deck)
      const owner = record ? personOf(record.player) : player
      return {
        player,
        name: nameOf(player),
        deck,
        deckName: record ? deckName(record) : '',
        borrowedFrom: owner === player ? '' : nameOf(owner),
        won: won.includes(index),
        place: places?.find(place => place.seat === index)?.place ?? null,
        out: running?.table.seats[index].out ?? null,
      }
    }),
  }
}
