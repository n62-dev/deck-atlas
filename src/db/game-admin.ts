import { edit } from './edit'
import type { Database } from './database'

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
      return { id: game.id, playedAt: game.playedAt, result: winners.length > 1 ? 'a draw' : `${won[0] ?? 'nobody'} won` }
    })
}

/** Whether this phone is the group's admin. */
export async function isAdmin(db: Database): Promise<boolean> {
  const list = (await db.list.get('current'))?.list
  return list !== undefined && list.admin.phone === (await db.thisPhone())?.id
}
