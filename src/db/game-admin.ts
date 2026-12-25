import { deckChoices, withDecks, type DeckChoice } from '../core/game-decks'
import { mergeFinder } from '../core/merged-into'
import { edit } from './edit'
import type { Database } from './database'
import { isDrawn } from '../core/winning'

/**
 * The admin's rights over games (docs/members-design.md section 1): to the bin, back out of it, and for good. Only the admin's device may; `edit` refuses the others and
 * the replay would not count their edits either. "For good" sets `deletedAt` too, so that a restore made meanwhile on another phone (before this edit in time) can't bring it back.
 */

export const binGame = (db: Database, id: string): Promise<void> => edit(db, id, { deletedAt: Date.now() })
export const restoreGame = (db: Database, id: string): Promise<void> => edit(db, id, { deletedAt: null })

export async function deleteGameForGood(db: Database, id: string): Promise<void> {
  const game = await db.games.get(id)
  const now = Date.now()
  await edit(db, id, { goneAt: now, deletedAt: game?.deletedAt ?? now })
}

/** Puts the decks of a finished game right, one for each seat; everything else of the game stays (src/core/game-decks.ts). Nothing is written if none changed. */
export async function changeDecks(db: Database, id: string, decks: readonly string[]): Promise<void> {
  const game = await db.games.get(id)
  if (!game) throw new Error(`${id} doesn't exist.`)
  const all = await db.decks.toArray()
  const deckOf = mergeFinder(all)
  // A deck that was merged since is still the one that was played.
  const next = game.result.seats.map((seat, index) => (deckOf(seat.deck) === deckOf(decks[index]) ? seat.deck : decks[index]))
  if (game.result.seats.every((seat, index) => seat.deck === next[index])) return
  for (const id of next) if (!all.some(deck => deck.id === id)) throw new Error(`${id} doesn't exist.`)
  await edit<'games'>(db, id, { result: withDecks(game.result, next) })
}

/** What the form for that shows, seat by seat; null if this phone doesn't have the game. */
export async function readDeckChoices(db: Database, id: string): Promise<DeckChoice[] | null> {
  const game = await db.games.get(id)
  return game ? deckChoices(game.result, await db.players.toArray(), await db.decks.toArray()) : null
}

/** A game in the bin, for the admin panel. */
export interface BinnedGame {
  id: string
  playedAt: number
  /** The winners' names, or "a draw". */
  result: string
}

/** The games in the bin that are not gone for good, the newest first. */
export async function readBinnedGames(db: Database): Promise<BinnedGame[]> {
  const [games, players] = [await db.games.toArray(), await db.players.toArray()]
  const name = (id: string) => players.find(player => player.id === id)?.name ?? 'someone'
  return games
    .filter(game => game.deletedAt !== null && game.goneAt === null)
    .sort((a, b) => b.playedAt - a.playedAt)
    .map(game => {
      const { seats, winners } = game.result
      const won = seats.filter(seat => winners.includes(seat.side)).map(seat => name(seat.player))
      return { id: game.id, playedAt: game.playedAt, result: isDrawn(game.result) ? 'a draw' : `${won.length > 1 && new Set(winners).size > 1 ? won.join(' and ') : (won[0] ?? 'nobody')} won` }
    })
}

/** Whether this phone is the group's admin. */
export async function isAdmin(db: Database): Promise<boolean> {
  const list = (await db.list.get('current'))?.list
  return list !== undefined && list.admin.phone === (await db.thisPhone())?.id
}
