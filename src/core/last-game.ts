import { deckName } from './deck-names'
import { mergeFinder } from './merged-into'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'
import { isDrawn } from './winning'

/** The line about the latest game on the home screen, as mockups/3-atlas.html words it: "Last game, Friday" over "Wren won with Krenko". */

export interface LastGame {
  /** The game's id, for its page in Chronicle (fb-7). */
  id: string
  playedAt: number
  /** "Wren won with Krenko", "Wren and Tobin won with Krenko and Kess", or "Draw between Wren and Tobin". */
  text: string
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "Wren", "Wren and Tobin", "Wren, Tobin and Isolde". */
const and = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`)

/** The latest game that isn't deleted, with its winners or who drew; null without games. Merged players and decks go by the one they joined. */
export function lastGame(games: GameRecord[], players: PlayerRecord[], decks: DeckRecord[]): LastGame | null {
  const game = games.filter(game => game.deletedAt === null).reduce<GameRecord | null>((last, game) => (!last || game.playedAt > last.playedAt ? game : last), null)
  if (!game) return null
  const [playerOf, deckOf] = [mergeFinder(players), mergeFinder(decks)]
  const playerName = (id: string) => players.find(player => player.id === playerOf(id))?.name ?? '—'
  const nameOfDeck = (id: string) => {
    const deck = decks.find(deck => deck.id === deckOf(id))
    return deck ? deckName(deck) : '—'
  }
  const { seats, winners } = game.result
  const won = seats.filter(seat => winners.includes(seat.side))
  const names = and(won.map(seat => playerName(seat.player)))
  if (isDrawn(game.result)) return { id: game.id, playedAt: game.playedAt, text: `Draw between ${names}` }
  return { id: game.id, playedAt: game.playedAt, text: `${names} won with ${and(won.map(seat => nameOfDeck(seat.deck)))}` }
}

/** When it was played, as the phone's calendar says: "today", "yesterday", a weekday within the last week, else the date. */
export function whenPlayed(playedAt: number, now: Date): string {
  const played = new Date(playedAt)
  const day = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  // Rounded, since a day with a change of the clocks is an hour shorter or longer.
  const daysAgo = Math.round((day(now) - day(played)) / 86_400_000)
  if (daysAgo <= 0) return 'today'
  if (daysAgo === 1) return 'yesterday'
  if (daysAgo < 7) return WEEKDAYS[played.getDay()]
  const date = `${played.getDate()} ${MONTHS[played.getMonth()]}`
  return played.getFullYear() === now.getFullYear() ? date : `${date} ${played.getFullYear()}`
}
