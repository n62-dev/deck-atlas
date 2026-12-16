import { listed, mergeFinder } from '../core/merged-into'
import { commanderNamesOf, deckName, shortNameOf } from '../core/deck-names'
import type { DeckRecord } from '../core/records'
import type { Database } from './database'
import { create } from './edit'

/** What the start screen needs from the group besides who is in it (`readGroup`): decks, and adding players and decks right at the table. */

/** A seat as it is kept while a game runs and in the game afterwards: ids of a player and a deck. */
export interface SeatIds {
  player: string
  deck: string
}

/** Every deck to choose from, by name. */
export async function readDecks(db: Database): Promise<DeckRecord[]> {
  const all = await db.decks.toArray()
  return listed(all).sort((a, b) => (a.label || a.commander).localeCompare(b.label || b.commander))
}

/** The names of the players in these seats, also after they were merged into someone else. A name that can't be found stays empty. */
export async function readNames(db: Database, seats: SeatIds[]): Promise<string[]> {
  const all = await db.players.toArray()
  const find = mergeFinder(all)
  return seats.map(({ player }) => all.find(other => other.id === find(player))?.name ?? '')
}

/** The commanders of the decks in these seats, first names only ("Thrasios" for "Thrasios, Triton Hero"): one or two per seat, none if the deck is gone. */
export async function readCommanders(db: Database, seats: SeatIds[]): Promise<string[][]> {
  const all = await db.decks.toArray()
  const find = mergeFinder(all)
  return seats.map(({ deck }) => {
    const found = all.find(other => other.id === find(deck))
    return found ? commanderNamesOf(found) : []
  })
}

/** What the decks in these seats are called, as the lists show them; empty if the deck is gone. */
export async function readDeckNames(db: Database, seats: SeatIds[]): Promise<string[]> {
  const all = await db.decks.toArray()
  const find = mergeFinder(all)
  return seats.map(({ deck }) => {
    const found = all.find(other => other.id === find(deck))
    return found ? deckName(found) : ''
  })
}

/** Someone new or a guest. Returns the id. */
export function addPlayer(db: Database, name: string): Promise<string> {
  return create(db, 'players', { name, createdAt: Date.now() })
}

/** A new deck for `owner`, with only what the table needs. It is a real deck from then on, to be filled in later. Returns the id. */
export function addDeck(db: Database, owner: string, commander: string, secondCommander: string): Promise<string> {
  return create(db, 'decks', { player: owner, commander, secondCommander, label: shortNameOf(commander, secondCommander) })
}
