import { listed, mergeFinder } from '../core/merged-into'
import type { PlayerRecord } from '../core/records'
import type { Database, Own } from './database'
import { create, edit } from './edit'

/** Which group this phone is in, and whose phone it is. See "Group" in docs/data-and-sync.md. */

export interface Group {
  own: Own
  /** Whose phone it is, also after they were merged into another player. */
  me: PlayerRecord | null
  /** Everyone to choose from, by name. */
  players: PlayerRecord[]
}

/** The group for the screens; null while this phone is in none. */
export async function readGroup(db: Database): Promise<Group | null> {
  const [own, all] = [await db.getOwn(), await db.players.toArray()]
  if (!own) return null
  const me = own.me === null ? null : mergeFinder(all)(own.me)
  return {
    own,
    me: all.find(player => player.id === me) ?? null,
    players: listed(all).sort((a, b) => a.name.localeCompare(b.name)),
  }
}

/** Starts a new group with its first player. */
export async function startGroup(db: Database, key: string, name: string): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await joinGroup(db, key)
    await addMe(db, name)
  })
}

/** Enters a group that exists. Its data comes with the first exchange, and then "Who are you?" can be answered. */
export async function joinGroup(db: Database, key: string): Promise<void> {
  await db.own.add({ id: 'own', key, me: null, joined: null })
}

/** Answers "Who are you?" with someone new. A second tap does nothing. */
export async function addMe(db: Database, name: string): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (await isAsked(db)) await chooseMe(db, await create(db, 'players', { name, createdAt: Date.now() }))
  })
}

/** Answers "Who are you?". From now on the player and their decks are changed on this phone only. */
export async function chooseMe(db: Database, player: string): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (!(await isAsked(db))) return
    const usedApp = (await db.players.get(player))?.usesApp
    await db.own.update('own', { me: player })
    await edit(db, player, { usesApp: true })
    await db.own.update('own', { joined: usedApp ? null : await usesAppSince(db, player) })
  })
}

/**
 * Takes back the answer. Others can look after that player again, but only if they use the app on no other phone: not if they already did
 * before this answer, or if a newer phone was given the same one.
 */
export async function forgetMe(db: Database): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const own = await db.getOwn()
    if (!own?.me) return
    if (own.joined === (await usesAppSince(db, own.me))) await edit(db, own.me, { usesApp: false })
    await db.own.update('own', { me: null, joined: null })
  })
}

/** Whether "Who are you?" is still open. */
async function isAsked(db: Database): Promise<boolean> {
  return (await db.getOwn())?.me === null
}

async function usesAppSince(db: Database, player: string): Promise<number | undefined> {
  return (await db.players.get(player))?.edits.usesApp?.time
}

/** Removes the group and all of its data from this phone. Other phones keep theirs. */
export async function leaveGroup(db: Database): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear()
  })
}
