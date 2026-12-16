import { changes, type DeckValues } from '../core/deck-form'
import { listed, mergeFinder } from '../core/merged-into'
import type { DeckRecord, PlayerRecord } from '../core/records'
import type { Database } from './database'
import { create, edit } from './edit'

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
    deck: decks.find(deck => deck.id === id) ?? null,
  }
}

/** Adds the deck, or changes only what differs from `before`, so that the other fields keep whoever set them last. Returns the deck's id. */
export async function saveDeck(db: Database, values: DeckValues, before: DeckRecord | null): Promise<string> {
  if (!before) return create(db, 'decks', values)
  const changed = changes(before, values)
  if (Object.keys(changed).length) await edit(db, before.id, changed)
  return before.id
}

/** Deleting only marks the deck, so that a phone that was away can't bring it back; its games still count. */
export function deleteDeck(db: Database, id: string): Promise<void> {
  return edit(db, id, { deletedAt: Date.now() })
}
