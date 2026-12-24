import { addChoices, addedGame, type AddChoices, type AddedGame } from '../core/add-game'
import type { Database } from './database'
import { create, NotOwner } from './edit'
import { isAdmin } from './game-admin'

/** Adds a game that was played without the app and returns its id. Only the admin's device does (docs/members-design.md section 1). */
export async function addGame(db: Database, game: AddedGame, now = Date.now()): Promise<string> {
  if (!(await isAdmin(db))) throw new NotOwner('the admin')
  const values = addedGame(game, now)
  if (!values) throw new Error('Something is missing in this game.')
  return create(db, 'games', values)
}

export const readAddChoices = async (db: Database): Promise<AddChoices> => addChoices(await db.players.toArray(), await db.decks.toArray(), await db.games.toArray())
