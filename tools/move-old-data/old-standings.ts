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
 * Several winners without teams each get a win, but share it in the score.
 */
export function standings(games: CountedGame[]): Standings {
  const result: Standings = { players: new Map(), decks: new Map(), ownDecks: new Map() }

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

      if (seat.player) add(result.players, seat.player)
      if (seat.deck) {
        add(result.decks, seat.deck)
        if (!seat.borrowed) add(result.ownDecks, seat.deck)
      } else {
        const unlisted = unlistedDeck(seat)
        if (unlisted) add(result.decks, unlisted.key)
        if (unlisted && unlisted.owner === seat.player) add(result.ownDecks, unlisted.key)
      }
    })
  }
  return result
}

/** A deck that isn't in the Atlas belongs to its `ownerPlayer`, or else to whoever played it. */
export function unlistedDeck({ player, label, borrowed, ownerPlayer }: CountedSeat): { key: string; owner: string } | null {
  if (!label || !player) return null
  const owner = (borrowed && ownerPlayer) || player
  return { key: `unlisted:${owner}:${label.toLowerCase()}`, owner }
}

/** Formats played in teams; null where everyone plays for themselves. */
export function teamCount(format: string, seats: number): number | null {
  const inTeams = (format === '2hg' && seats === 4) || (format === 'emperor' && seats === 6) || (format === 'archenemy' && seats >= 3)
  return inTeams ? 2 : null
}

/** A game night runs from 6 in the morning to 6 the next, so a game after midnight belongs to the evening before. */
export function nightOf(playedAt: number): string {
  const date = new Date(playedAt - 6 * 60 * 60 * 1000)
  const twoDigits = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
}
