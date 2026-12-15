import { mergeFinder } from './merged-into'
import type { DeckRecord, PlayerRecord } from './records'

/** The standings as the old page counted them: games, wins, and wins above par. */

/** What the standings need to know about a game. */
export interface CountedGame {
  format: string
  playedAt: number
  finished: boolean
  deletedAt: number | null
  /** Seat numbers from 0. */
  winners: number[]
  draw: boolean
  seats: CountedSeat[]
}

export interface CountedSeat {
  player: string | null
  /** null: no deck, or one that isn't in the Atlas and only has a label. */
  deck: string | null
  label: string
  borrowed: boolean
  /** Whose deck it was, for a borrowed one that isn't in the Atlas. */
  ownerPlayer: string | null
}

export interface StandingsRow {
  played: number
  won: number
  /** The fair share of wins: in each game one divided by the number of sides. */
  par: number
  /** Wins above par, shown as +/−. */
  score: number
}

export interface Standings {
  /** By player id. */
  players: Map<string, StandingsRow>
  /** By deck id, or `unlisted:{player id}:{label}` for a deck that isn't in the Atlas. Whoever played it. */
  decks: Map<string, StandingsRow>
  /** The same, counting only games in which its owner played it. */
  ownDecks: Map<string, StandingsRow>
}

/**
 * A draw or a game without a winner counts as played but adds no par. Everyone on a winning team gets a whole win.
 * Several winners without teams each get a win, but share it in the score. Merged players and decks count as the one
 * they were merged into.
 */
export function standings(
  games: CountedGame[],
  players: Pick<PlayerRecord, 'id' | 'mergedInto'>[],
  decks: Pick<DeckRecord, 'id' | 'mergedInto'>[],
): Standings {
  const result: Standings = { players: new Map(), decks: new Map(), ownDecks: new Map() }
  const personOf = mergeFinder(players)
  const deckOf = mergeFinder(decks)

  for (const game of games) {
    if (!game.finished || game.deletedAt !== null) continue
    const teams = teamCount(game.format, game.seats.length)
    const decided = !game.draw && game.winners.length > 0
    const par = decided ? 1 / (teams ?? game.seats.length) : 0
    const credit = teams ? 1 : 1 / game.winners.length

    game.seats.forEach((seat, index) => {
      const won = game.winners.includes(index)
      const add = (rows: Map<string, StandingsRow>, key: string) => {
        const row = rows.get(key) ?? { played: 0, won: 0, par: 0, score: 0 }
        rows.set(key, {
          played: row.played + 1,
          won: row.won + (won ? 1 : 0),
          par: row.par + par,
          score: row.score + (won ? credit : 0) - par,
        })
      }

      if (seat.player) add(result.players, personOf(seat.player))
      if (seat.deck) {
        const deck = deckOf(seat.deck)
        add(result.decks, deck)
        if (!seat.borrowed) add(result.ownDecks, deck)
      } else if (seat.label && seat.player) {
        const lender = seat.borrowed ? seat.ownerPlayer : null
        const key = `unlisted:${personOf(lender ?? seat.player)}:${seat.label.toLowerCase()}`
        add(result.decks, key)
        if (!lender) add(result.ownDecks, key)
      }
    })
  }
  return result
}

/** Formats played in teams; null where everyone plays for themselves. */
function teamCount(format: string, seats: number): number | null {
  const inTeams = (format === '2hg' && seats === 4) || (format === 'emperor' && seats === 6) || (format === 'archenemy' && seats >= 3)
  return inTeams ? 2 : null
}

/** A game night runs from 6 in the morning to 6 the next, so a game after midnight belongs to the evening before. */
export function nightOf(playedAt: number): string {
  const date = new Date(playedAt - 6 * 60 * 60 * 1000)
  const twoDigits = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
}
