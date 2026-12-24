import { deletedDecks, listDecks, type Added, type ListedDeck } from '../core/deck-list'
import { deckPage, type DeckPage } from '../core/deck-page'
import type { Database } from './database'
import { isAdmin } from './group'
import { START_SIGNER } from './starting-edits'

/**
 * When each deck was added: the time of the edit that made it, which every phone keeps, also after a Fresh start (`winners` of the replay), and which no later change
 * touches. Not for decks from the move: their one edit has the time of their last change on the old page.
 */
async function readAdded(db: Database): Promise<Added> {
  const made = await db.edits.where('record').startsWith('decks/').filter(({ create, signer }) => create === true && signer !== START_SIGNER).toArray()
  return new Map(made.map(({ record, time }) => [record, time]))
}

/** Atlas's list: every deck with its owner and record, and those in "Deleted decks". */
export async function readDeckList(db: Database): Promise<{ listed: ListedDeck[]; deleted: ListedDeck[] }> {
  const me = (await db.getOwn())?.me ?? null
  const players = await db.players.toArray()
  const decks = await db.decks.toArray()
  const games = await db.games.toArray()
  const added = await readAdded(db)
  return { listed: listDecks(players, decks, games, me, added), deleted: deletedDecks(players, decks, games, me, added) }
}

/** A deck's page, as seen by whoever this phone belongs to; null if this phone doesn't have the deck. */
export async function readDeckPage(db: Database, id: string): Promise<DeckPage | null> {
  const own = await db.getOwn()
  const players = await db.players.toArray()
  const decks = await db.decks.toArray()
  const games = await db.games.toArray()
  return deckPage(id, own?.me ?? null, players, decks, games, await isAdmin(db))
}
