import { joinPhones } from '../core/fields'
import { listed, mergeFinder } from '../core/merged-into'
import { phonesOf } from '../core/permission'
import { GROUP_ID, type PlayerRecord } from '../core/records'
import type { Database, Own } from './database'
import { create, edit, takeBackAnswers } from './edit'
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

/**
 * This phone's answers in groups it left, kept on the phone (E4-5): the group's data keeps them, and after joining again they are no other
 * phone. Only ids; `storage` is localStorage, and none where there is none.
 */
export const LEFT_ANSWERS = 'deck-atlas-left-answers'
type Kept = Pick<Storage, 'getItem' | 'setItem'> | undefined

function leftAnswers(storage: Kept): string[] {
  try {
    const answers: unknown = JSON.parse(storage?.getItem(LEFT_ANSWERS) ?? '[]')
    return Array.isArray(answers) ? answers.filter(answer => typeof answer === 'string') : []
  } catch {
    return []
  }
}

const phoneStorage = (): Kept => globalThis.localStorage

/** The group for the screens; null while this phone is in none. */
export async function readGroup(db: Database, storage = phoneStorage()): Promise<Group | null> {
  const [own, all] = [await db.getOwn(), await db.players.toArray()]
  if (!own) return null
  const mine = [own.answer, ...leftAnswers(storage)]
  const me = own.me === null ? null : mergeFinder(all)(own.me)
  return {
    own,
    name: await readGroupName(db),
    me: all.find(player => player.id === me) ?? null,
    players: listed(all).sort((a, b) => a.name.localeCompare(b.name)),
    otherPhones: new Map(
      all.map(player => [player.id, phonesOf(player.id, all).filter(answer => !mine.includes(answer)).length] as const).filter(([, count]) => count > 0)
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
export async function addMe(db: Database, name: string, storage = phoneStorage()): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (await isAsked(db)) await chooseMe(db, await create(db, 'players', { name, createdAt: Date.now() }), storage)
  })
}

/**
 * Answers "Who are you?": adds this phone's entry to the player's phones. From now on the player and their decks are changed only on
 * phones that belong to them. This phone's answers from before it left the group are taken back, whichever player they were for, so no phone
 * counts them (E4-5, E1-1).
 */
export async function chooseMe(db: Database, player: string, storage = phoneStorage()): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (!(await isAsked(db))) return
    const answer = crypto.randomUUID()
    await db.own.update('own', { me: player, answer })
    await setAnswers(db, player, { [answer]: true })
    const left = leftAnswers(storage)
    for (const { id, phones } of await db.players.toArray()) {
      const standing = left.filter(old => phones?.[old])
      if (standing.length) await takeBackAnswers(db, id, standing)
    }
  })
}

/** Answers "Who are you?" anew, with a player of the group or someone new by name, in one step: the old answer goes only if the new one is saved. */
export async function changeMe(db: Database, to: { player: string } | { name: string }, storage = phoneStorage()): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await forgetMe(db)
    if ('player' in to) await chooseMe(db, to.player, storage)
    else await addMe(db, to.name, storage)
  })
}

/** Takes back the answer, and only this phone's: others look after that player again once no other phone belongs to them. */
export async function forgetMe(db: Database): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const own = await db.getOwn()
    if (!own?.me) return
    if (own.answer) await setAnswers(db, own.me, { [own.answer]: false })
    await db.own.update('own', { me: null, answer: null })
  })
}

async function setAnswers(db: Database, player: string, answers: Record<string, boolean>) {
  const phones = (await db.players.get(player))?.phones ?? {}
  await edit(db, player, { phones: joinPhones(phones, answers) })
}

/** Whether "Who are you?" is still open. */
async function isAsked(db: Database): Promise<boolean> {
  return (await db.getOwn())?.me === null
}

/**
 * Removes the group and all of its data from this phone, with the running game and the last table, which point at its players and decks.
 * Other phones keep theirs. Settings offers it only while no game runs.
 */
export async function leaveGroup(db: Database, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage): Promise<void> {
  const answer = (await db.getOwn())?.answer
  try {
    if (answer) storage.setItem(LEFT_ANSWERS, JSON.stringify([...leftAnswers(storage), answer]))
  } catch {
    // Without storage the old alias is "on another phone" after joining again, as before.
  }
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
