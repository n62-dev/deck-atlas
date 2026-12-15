import type { Database } from './database'
import { create, edit } from './edit'

/** Which group this phone is in, and whose phone it is. See "Group" in docs/data-and-sync.md. */

/** Starts a new group with its first player. */
export async function startGroup(db: Database, key: string, name: string): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await joinGroup(db, key)
    await chooseMe(db, await create(db, 'players', { name, createdAt: Date.now() }))
  })
}

/** Enters a group that exists. Its data comes with the first exchange, and then "Who are you?" can be answered. */
export async function joinGroup(db: Database, key: string): Promise<void> {
  await db.own.add({ id: 'own', key, me: null })
}

/** Answers "Who are you?". From now on the player and their decks are changed on this phone only. */
export async function chooseMe(db: Database, player: string): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await db.own.update('own', { me: player })
    await edit(db, player, { usesApp: true })
  })
}

/** Takes back a wrong answer, so others can look after that player again. */
export async function forgetMe(db: Database): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const own = await db.own.get('own')
    if (!own?.me) return
    await edit(db, own.me, { usesApp: false })
    await db.own.update('own', { me: null })
  })
}

/** Removes the group and all of its data from this phone. Other phones keep theirs. */
export async function leaveGroup(db: Database): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear()
  })
}
