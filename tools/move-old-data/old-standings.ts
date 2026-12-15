/** Games and wins as the old page counted them. old-standings.test.ts compares it with the page itself. */

/** What the standings need to know about a finished game, with the names and ids of the old page. */
export interface OldGame {
  /** Seat numbers from 0. */
  winners: number[]
  draw: boolean
  seats: OldSeat[]
}

export interface OldSeat {
  player: string
  /** null: "Deck not listed", which only has a name. */
  deck: string | null
  label: string
  borrowed: boolean
  /** Whose deck it was, for a borrowed one that isn't listed. */
  ownerPlayer?: string
}

export type Count = [games: number, wins: number]

export interface Standings {
  /** By player id. */
  players: Map<string, Count>
  /** By deck id or `unlistedKey`, only the games in which its owner played it. */
  ownDecks: Map<string, Count>
}

export function standings(games: OldGame[]): Standings {
  const result: Standings = { players: new Map(), ownDecks: new Map() }
  for (const { seats, winners } of games) {
    seats.forEach((seat, index) => {
      const add = (counts: Map<string, Count>, key: string) => {
        const [played, won] = counts.get(key) ?? [0, 0]
        counts.set(key, [played + 1, won + (winners.includes(index) ? 1 : 0)])
      }
      add(result.players, seat.player)
      if (!seat.borrowed) add(result.ownDecks, seat.deck ?? unlistedKey(seat))
    })
  }
  return result
}

/** A deck that wasn't listed counts as one deck for its owner and name, in small or capital letters. */
export function unlistedKey({ player, label, ownerPlayer }: OldSeat): string {
  return `${ownerPlayer || player}: ${label.toLowerCase()}`
}
