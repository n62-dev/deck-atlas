import { deletedDecks, listDecks, type ListedDeck } from '../core/deck-list'
import { deckPage, type DeckPage } from '../core/deck-page'
import type { Database } from './database'
import { isAdmin } from './group'

/** Atlas's list: every deck with its owner and record, and those in "Deleted decks". */
export async function readDeckList(db: Database): Promise<{ listed: ListedDeck[]; deleted: ListedDeck[] }> {
  const me = (await db.getOwn())?.me ?? null
  const players = await db.players.toArray()
  const decks = await db.decks.toArray()
  const games = await db.games.toArray()
  return { listed: listDecks(players, decks, games, me), deleted: deletedDecks(players, decks, games, me) }
}

/** A deck's page, as seen by whoever this phone belongs to; null if this phone doesn't have the deck. */
export async function readDeckPage(db: Database, id: string): Promise<DeckPage | null> {
  const own = await db.getOwn()
  const players = await db.players.toArray()
  const decks = await db.decks.toArray()
  const games = await db.games.toArray()
  return deckPage(id, own?.me ?? null, players, decks, games, await isAdmin(db))
}
