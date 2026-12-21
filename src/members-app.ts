import { readStartingFile, type StartingFile } from './core/starting-file'
import { fromBase64Url, toBase64Url } from './crypto/bytes'
import { checkCode, newPairCode, pairLink, readPairLink, type PairCode } from './crypto/joining'
import type { PhoneKind } from './crypto/list'
import type { PasskeySigner } from './crypto/list-accept'
import { askPasskey, createPasskey } from './crypto/passkey'
import { mergeFinder } from './core/merged-into'
import { Database, db, ownPhone } from './db/database'
import { create } from './db/edit'
import { renewOwnPhone } from './db/own-phone'
import { chooseGroup } from './db/groups'
import { currentList, membersDatabaseName } from './db/members-database'
import { startGroup } from './db/start-group'
import { startAdminJoining, type Status } from './members-admin'
import { exportMembersFile, importMembersFile } from './members-file-link'
import { startJoining } from './members-join'
import { session } from './members-link'
import type { Intro } from './sync/joining-room'

/**
 * What the screens of Settings call to start a group, join one, add a device and move a file (docs/members-design.md sections 4, 5 and 8). The screens may not use
 * `crypto/` or the joining functions themselves, so this file hands them the plain things: texts, names, booleans. The text-only screens of M6a use it; M6b's polished ones
 * (QR codes, the admin panel) call the same functions.
 */

const credentialKey = (group: string) => `deck-atlas-passkey-${group}`

/** The page's host name: what a passkey is made for, and what the list stores. */
const rpId = () => location.hostname

// --- Starting ---

export interface NewGroup {
  groupName: string
  myName: string
  /** Make this device's own passkey (the default); false: start without one (docs/members-design.md section 1). */
  withPasskey: boolean
  file?: StartingFile | null
  me?: string
}

/**
 * Starts a group on this phone with a database of its own and chooses it for the next start. Returns the recovery code, shown once; the screen then starts the app anew
 * (`startAnew`). Throws if the person cancels the passkey (nothing is made then).
 */
export async function startNewGroup({ withPasskey, ...options }: NewGroup): Promise<string> {
  const passkey = withPasskey ? await createPasskey(rpId(), options.myName) : null
  const { db: made, code } = await startGroup({ ...options, phone: await ownPhone, origin: location.origin, rpId: rpId(), passkey: passkey?.spki ?? null })
  if (passkey) localStorage.setItem(credentialKey((await currentList(made))!.group), toBase64Url(passkey.id))
  chooseGroup(made.name)
  made.close()
  return code
}

/** A starting file (made by the moving script) read from its text, with the players in it to choose who this phone is; null if it isn't one. */
export function readStarting(text: string): { file: StartingFile; players: { id: string; name: string }[]; group: string | null } | null {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  const file = readStartingFile(raw, Date.now())
  if (!file) return null
  const named = (id: string) => file.records.find(record => record.id === id)?.fields.name
  const players = file.records.filter(record => record.id.startsWith('players/')).map(({ id, fields }) => ({ id, name: String(fields.name) }))
  return { file, players, group: typeof named('group/this') === 'string' ? (named('group/this') as string) : null }
}

/** Signs an admin action with this device's passkey if the group has any; null if the admin went without. Throws if this device holds none of the list's. */
export async function passkeyFor(database: Database): Promise<PasskeySigner | null> {
  const list = await currentList(database)
  if (!list || list.admin.passkeys.length === 0) return null
  const id = localStorage.getItem(credentialKey(list.group))
  if (!id) throw new Error('This device holds none of the group’s passkeys')
  return askPasskey(fromBase64Url(id)!, list.admin.rpId)
}

// --- Joining by the two codes, as text ---

/** This device's code for one joining: made when the page opens, shown as text, and kept for the one joining. */
export interface Code {
  pair: PairCode
  text: string
}

export async function newCode(): Promise<Code> {
  const phone = await ownPhone
  const pair = newPairCode(phone.publicKeys, phone.id)
  return { pair, text: pairLink(pair) }
}

/** Whether a scanned or pasted text is a joining code. */
export const isCode = (text: string): boolean => readPairLink(text) !== null

/** The check code of both codes, which the two people compare out loud. null if the typed text isn't a code. */
export async function checkOf(own: Code, otherText: string): Promise<string | null> {
  const other = readPairLink(otherText)
  return other ? checkCode(own.pair, other) : null
}

export interface Joining {
  check: string
  /** Who is admin of which group: shown before the person goes on. */
  intro: Promise<Intro>
  /** The person said yes: true once this device is in the group, which is now the chosen one (start the app anew). */
  confirm: () => Promise<boolean>
  close: () => Promise<void>
}

/** The new device's side: null if the text isn't the admin's code. */
export async function joinGroup(own: Code, adminText: string): Promise<Joining | null> {
  const scanned = readPairLink(adminText)
  if (!scanned) return null
  const side = await startJoining(await ownPhone, { own: own.pair, scanned })
  return {
    check: await checkCode(own.pair, scanned),
    intro: side.intro,
    close: side.close,
    async confirm() {
      await side.confirm()
      const joined = await side.done
      if (!joined) return false
      chooseGroup(membersDatabaseName(joined.group))
      joined.db.close()
      return true
    },
  }
}

export interface Adding {
  check: string
  /** The device in the room, once it has said hello: its status on the list. */
  status: Promise<Status>
  /** The device's person said yes. */
  confirmed: Promise<unknown>
  /** Adds a new device to the list (asks for the passkey if the group has any), and sends it the group. A server needs its `label` and has no player. */
  add: (pick: { kind: PhoneKind; player: string; newPlayer: string; label: string; relabel?: { id: string; label: string } }) => Promise<void>
  /** A listed device that was away: sends it what it lacks. */
  catchUp: () => Promise<void>
  close: () => Promise<void>
}

/** The admin's side: null if the text isn't the new device's code. */
export async function addDevice(own: Code, deviceText: string, groupName: string, adminName: string): Promise<Adding | null> {
  const scanned = readPairLink(deviceText)
  const list = await currentList(db)
  if (!scanned || !list) return null
  const side = await startAdminJoining(db, await ownPhone, session.link, { keys: (await ownPhone).keys, own: own.pair, scanned, intro: { group: list.group, groupName, adminName } })
  return {
    check: await checkCode(own.pair, scanned),
    status: side.candidate.then(found => found.status),
    confirmed: side.went,
    // A new player is made first, as the admin's own record: a guest, until this device is on the list for them.
    add: async ({ kind, player, newPlayer, label, relabel }) => {
      const passkey = await passkeyFor(db)
      // The list's `name` is the player's name, what the group page shows (a server's is its label); the new device types nothing.
      const name = kind === 'server' ? label : newPlayer || ((await db.players.get(player))?.name ?? '')
      const id = kind === 'server' ? '' : newPlayer ? await create(db, 'players', { name: newPlayer }) : player
      await side.add({ player: id, name, kind, label, relabel }, passkey)
    },
    catchUp: side.catchUp,
    close: side.close,
  }
}

/** The devices the list gives this player, with their labels: when a second one is added, the admin labels both. */
export async function devicesOf(player: string): Promise<{ id: string; label: string }[]> {
  const [list, players] = [await currentList(db), await db.players.toArray()]
  const find = mergeFinder(players)
  return (list?.phones ?? []).filter(phone => phone.kind === 'device' && find(phone.player) === find(player)).map(({ id, label }) => ({ id, label }))
}

/** Whether the group's list names a passkey, so that adding a device asks for the lock. */
export async function groupHasPasskey(): Promise<boolean> {
  return ((await currentList(db))?.admin.passkeys.length ?? 0) > 0
}

/** A removed device joins again: new keys for this phone (its old id can't be listed again). The screen starts the app anew after it. */
export const renewKeys = renewOwnPhone

// --- Files ---

/** The group's file as text: its backup, and what goes through a messenger. */
export const groupFile = (): Promise<string> => exportMembersFile(db)

/** Reads a file into this group; throws `FileProblem` in words. If it brought a new secret, the connection moves to its room. */
export async function openGroupFile(text: string): Promise<{ lists: number; edits: number; forged: number }> {
  const done = await importMembersFile(db, await ownPhone, text)
  if (done.secret !== null) void session.link?.moveToNewestSecret()
  else if (done.fresh.length > 0) void session.link?.share(done.fresh).catch(() => {})
  return done
}
