import { changes, type DeckValues } from '../core/deck-form'
import { listed, mergeFinder } from '../core/merged-into'
import { mayDeleteForGood, ownerOf } from '../core/permission'
import type { DeckRecord, PlayerRecord } from '../core/records'
import type { Database } from './database'
import { create, edit, NotOwner } from './edit'
import { isAdmin } from './group'

/** Atlas's form for adding and changing a deck. See "Adding a deck" in docs/atlas-design.md. */

export interface DeckFormData {
  /** Whose phone this is, also after they were merged into another player; null until "Who are you?" is answered. */
  me: string | null
  /** The owners to choose from, by name. */
  players: PlayerRecord[]
  /** Every deck, for finding one with the same owner and commander. */
  decks: DeckRecord[]
  /** The deck being changed; null for a new one, or if this phone doesn't have it. */
  deck: DeckRecord | null
}

/** What the form starts with. `id` is the deck to change, null for a new one. */
export async function readDeckForm(db: Database, id: string | null): Promise<DeckFormData> {
  const own = await db.getOwn()
  const players = await db.players.toArray()
  const decks = await db.decks.toArray()
  return {
    me: own?.me ? mergeFinder(players)(own.me) : null,
    players: listed(players).sort((a, b) => a.name.localeCompare(b.name)),
    decks,
    // A deck merged into another is changed as the one it was merged into, which its page shows (screens-2).
    deck: decks.find(deck => id !== null && deck.id === mergeFinder(decks)(id)) ?? null,
  }
}

/** Adds the deck, or changes only what differs from `before`, so that the other fields keep whoever set them last. Returns the deck's id. */
export async function saveDeck(db: Database, values: DeckValues, before: DeckRecord | null): Promise<string> {
  if (!before) return create(db, 'decks', values)
  const changed = changes(before, values)
  if (Object.keys(changed).length) await edit(db, before.id, changed)
  return before.id
}

/** What a failed save, delete or restore of a deck says. One that became someone else's meanwhile can't be changed here, however often it is tried. */
export const notSaved = (error: unknown): string =>
  error instanceof NotOwner ? `Only ${error.owner || 'its owner'} can change this deck now.` : 'Not saved. Try again.'

/** Deleting only marks the deck, so that a phone that was away can't bring it back; its games still count. */
export function deleteDeck(db: Database, id: string): Promise<void> {
  return edit(db, id, { deletedAt: Date.now() })
}

/** Brings a deleted deck back, with its games, as if it had never been deleted: an edit newer than the delete. */
export function restoreDeck(db: Database, id: string): Promise<void> {
  return edit(db, id, { deletedAt: null })
}

/**
 * A deleted deck can't be restored any more, also not by a phone that restored it meanwhile. With games it keeps its name and commanders,
 * which they show; without, it is wiped, and keeps only its owner, which every deck needs. Only its owner may do it, also when they don't
 * use the app, so that a phone that hasn't heard they do can't wipe their deck (et-49). See "Restoring and deleting for good" in
 * docs/data-and-sync.md.
 */
export async function deleteDeckForGood(db: Database, id: string): Promise<void> {
  const deck = await db.decks.get(id)
  if (deck?.deletedAt === null) throw new Error('Only a deleted deck can be deleted for good.')
  const players = await db.players.toArray()
  if (deck && !mayDeleteForGood(deck, (await db.getOwn())?.me ?? null, players, await isAdmin(db))) {
    throw new NotOwner(players.find(player => player.id === ownerOf(deck, players))?.name ?? '')
  }
  const of = mergeFinder(await db.decks.toArray())
  const played = (await db.games.toArray()).some(game => game.result.seats.some(seat => of(seat.deck) === id))
  const wiped = { commander: '', secondCommander: '', label: '', bracket: null, mix: null, deckUrl: '', description: '' }
  // `deletedAt` again, so that a restore made meanwhile on another phone (before this edit in time) can't leave the deck listed.
  await edit(db, id, { goneAt: Date.now(), deletedAt: deck?.deletedAt ?? Date.now(), ...(!played && wiped) })
}
