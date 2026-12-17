import { joinPhones } from '../core/fields'
import { listed, mergeFinder } from '../core/merged-into'
import { phonesOf } from '../core/permission'
import { GROUP_ID, type PlayerRecord } from '../core/records'
import type { Database, Own } from './database'
import { create, edit } from './edit'
import { clearLastTable, clearRunningGame } from './running-game'

/** Which group this phone is in, and whose phone it is. See "Group" in docs/data-and-sync.md. */

export interface Group {
  own: Own
  /** The group's name; null until its data has arrived on a phone that joined. */
  name: string | null
  /** Whose phone it is, also after they were merged into another player. */
  me: PlayerRecord | null
  /** Everyone to choose from, by name. */
  players: PlayerRecord[]
  /** How many other phones each player is picked on (players on none left out): shown in the list, and picking one asks first. */
  otherPhones: Map<string, number>
}

/** The group for the screens; null while this phone is in none. */
export async function readGroup(db: Database): Promise<Group | null> {
  const [own, all] = [await db.getOwn(), await db.players.toArray()]
  if (!own) return null
  const me = own.me === null ? null : mergeFinder(all)(own.me)
  return {
    own,
    name: await readGroupName(db),
    me: all.find(player => player.id === me) ?? null,
    players: listed(all).sort((a, b) => a.name.localeCompare(b.name)),
    otherPhones: new Map(
      all.map(player => [player.id, phonesOf(player.id, all).filter(answer => answer !== own.answer).length] as const).filter(([, count]) => count > 0)
    ),
  }
}

/** The group's name, for home and Settings; null in no group, or until the group's data has arrived. */
export async function readGroupName(db: Database): Promise<string | null> {
  return (await db.group.get(GROUP_ID))?.name ?? null
}

/** Starts a new group, with its name and its first player. */
export async function startGroup(db: Database, key: string, groupName: string, myName: string): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await joinGroup(db, key)
    await create(db, 'group', { name: groupName })
    await addMe(db, myName)
  })
}

/** Everyone may rename the group; the newest name wins on every phone. */
export async function renameGroup(db: Database, name: string): Promise<void> {
  await edit(db, GROUP_ID, { name })
}

/** Enters a group that exists. Its data comes with the first exchange, and then "Who are you?" can be answered. */
export async function joinGroup(db: Database, key: string): Promise<void> {
  await db.own.add({ id: 'own', key, me: null, answer: null })
}

/** Answers "Who are you?" with someone new. A second tap does nothing. */
export async function addMe(db: Database, name: string): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (await isAsked(db)) await chooseMe(db, await create(db, 'players', { name, createdAt: Date.now() }))
  })
}

/**
 * Answers "Who are you?": adds this phone's entry to the player's phones. From now on the player and their decks are changed only on
 * phones that belong to them.
 */
export async function chooseMe(db: Database, player: string): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (!(await isAsked(db))) return
    const answer = crypto.randomUUID()
    await db.own.update('own', { me: player, answer })
    await setAnswer(db, player, answer, true)
  })
}

/** Answers "Who are you?" anew, with a player of the group or someone new by name, in one step: the old answer goes only if the new one is saved. */
export async function changeMe(db: Database, to: { player: string } | { name: string }): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await forgetMe(db)
    if ('player' in to) await chooseMe(db, to.player)
    else await addMe(db, to.name)
  })
}

/** Takes back the answer, and only this phone's: others look after that player again once no other phone belongs to them. */
export async function forgetMe(db: Database): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const own = await db.getOwn()
    if (!own?.me) return
    if (own.answer) await setAnswer(db, own.me, own.answer, false)
    await db.own.update('own', { me: null, answer: null })
  })
}

async function setAnswer(db: Database, player: string, answer: string, standing: boolean) {
  const phones = (await db.players.get(player))?.phones ?? {}
  await edit(db, player, { phones: joinPhones(phones, { [answer]: standing }) })
}

/** Whether "Who are you?" is still open. */
async function isAsked(db: Database): Promise<boolean> {
  return (await db.getOwn())?.me === null
}

/**
 * Removes the group and all of its data from this phone, with the running game and the last table, which point at its players and decks.
 * Other phones keep theirs. Settings offers it only while no game runs.
 */
export async function leaveGroup(db: Database, storage: Pick<Storage, 'removeItem'> = localStorage): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear()
  })
  clearRunningGame(storage, db.name)
  clearLastTable(storage, db.name)
}

/** Whether this phone holds any of the group's decks or games, which leaving would delete. */
export async function holdsDecksOrGames(db: Database): Promise<boolean> {
  return (await db.decks.count()) + (await db.games.count()) > 0
}
