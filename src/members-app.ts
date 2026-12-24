import { readStartingFile, type StartingFile } from './core/starting-file'
import { newJoinNonce, newPairCode, pairLink, readPairLink, type PairCode } from './crypto/joining'
import type { AdminPasskey, PhoneKind } from './crypto/list'
import type { PasskeySigner } from './crypto/list-accept'
import { askPasskey, createPasskey } from './crypto/passkey'
import { mergeFinder } from './core/merged-into'
import { usesApp } from './core/permission'
import { db, openPhone } from './db/database'
import { DEVICE_STOPPED } from './db/admin-lock'
import { create } from './db/edit'
import { forgetGroupPhone, keepGroupPhone, loadGroupPhone, newPhone, type Phone } from './db/own-phone'
import { chooseGroup, holdsGroup, leaveOpenGroup } from './db/groups'
import { currentList, groupOfDatabase, membersDatabaseName, type MembersDatabase } from './db/members-database'
import { newGroupId, startGroup } from './db/start-group'
import { withoutGroup } from './db/without-group'
import { startAdminJoining, type Status } from './members-admin'
import { exportMembersFile, importMembersFile } from './members-file-link'
import { startJoining } from './members-join'
import { session } from './members-link'
import { passkeyFor, proofOf, rpId } from './members-passkeys'
import type { Intro, JoinOptions } from './sync/joining-room'
import { note } from './sync/log'

/**
 * What the screens of Settings call to start a group, join one, add a device and move a file (docs/members-design.md sections 4, 5 and 8). The screens may not use
 * `crypto/` or the joining functions themselves, so this file hands them the plain things: texts, names, booleans. The text-only screens of M6a use it; M6b's polished ones
 * (QR codes, the admin panel) call the same functions.
 */

// --- Starting ---

export interface NewGroup {
  groupName: string
  myName: string
  /** The passkeys made before (`makeDevicePasskey`, `makeSecurityKey`): one or two; none: start without one (docs/members-design.md section 1). */
  passkeys: AdminPasskey[]
  file?: StartingFile | null
  me?: string
}

/**
 * Starts a group on this phone with a database of its own and chooses it for the next start. Returns the recovery code, shown once; the screen then starts the app anew
 * (`startAnew`). Throws if the person cancels the passkey (nothing is made then).
 */
export async function startNewGroup(options: NewGroup): Promise<string> {
  // The keys are made for this group and kept first: a crash after it leaves keys no group uses (harmless), not a group without keys.
  const [phone, group] = [await newPhone(), newGroupId()]
  await keepGroupPhone(group, phone)
  try {
    const { db: made, code } = await startGroup({ ...options, group, phone, origin: location.origin, rpId: rpId(), prove: proofOf })
    chooseGroup(made.name)
    made.close()
    return code
  } catch (error) {
    await forgetGroupPhone(group)
    throw error
  }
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

// --- Joining by the two codes, as text ---

/** This device's code for one joining: made when the page opens, shown as text, and kept for the one joining. */
export interface Code {
  pair: PairCode
  text: string
  /** The keys the code is of: the open group's, for the admin; for a joining, new ones (kept only once the welcome is opened), or the group's own when scanning in from its page. */
  phone: Phone
  /** The group a joining is for ("Scan in with the admin" on that group's page); null for a fresh joining, whose keys belong to no group yet. */
  group: string | null
  /** A joining's nonce, kept with the code for the admin code it was made for: Cancel and the same admin code again commits to the same nonce (bug hunt J5), as the admin that has the first commit expects. */
  nonce?: { admin: string; value: string }
}

const codeOf = (phone: Phone, group: string | null): Code => {
  const pair = newPairCode(phone.publicKeys, phone.id)
  return { pair, text: pairLink(pair), phone, group }
}

/** The admin's code, of the open group's keys. */
export async function newCode(): Promise<Code> {
  return codeOf(await openPhone(), groupOfDatabase(db.name))
}

/**
 * The code of a device that joins. From "+ Join a group" (no `group`) it has new keys of its own, for the group the admin names, so no other group on this phone can be told
 * it is the same phone. From a group's page ("Scan in with the admin") it has that group's keys, to catch up there.
 */
export async function newJoinCode(group?: string): Promise<Code> {
  const phone = group === undefined ? await newPhone() : await loadGroupPhone(group)
  if (!phone) throw new Error('This phone has no keys in this group')
  return codeOf(phone, group ?? null)
}

/** Whether a scanned or pasted text is a joining code. */
export const isCode = (text: string): boolean => readPairLink(text) !== null

export interface Joining {
  /** The check code of both codes and both nonces, once the admin's device answered. */
  check: Promise<string>
  /** Either side got the other's code as text: the two people compare the check codes before the group is shown. */
  compare: Promise<boolean>
  /** Who is admin of which group: shown before the person goes on. */
  intro: Promise<Intro>
  /**
   * Resolves, after the intro, with why this device can't go on, null if it can: the group is on this phone already ('already-here', from "+"), or the admin is of another group
   * than the page it scanned in from ('other-group', whose keys must never join a group they were not made for). The screen then stops.
   */
  problem: Promise<'already-here' | 'other-group' | null>
  /** The admin's device refused this device, which it had removed: it has to join with new keys. */
  refused: Promise<void>
  /** The admin's person stopped: the check codes differ. */
  stopped: Promise<void>
  /** The joining's time is up before the group came: nothing will come, start again. */
  expired: Promise<void>
  /** The admin's device runs another protocol version: nothing will come. Which of the two is the older one: this device or the other. */
  outdated: Promise<'this' | 'other'>
  /** This side stops (the check codes differ): the admin is told. */
  stop: () => Promise<void>
  /** The person said yes: true once this device is in the group, which is now the chosen one (start the app anew). */
  confirm: () => Promise<boolean>
  close: () => Promise<void>
}

/** The new device's side: null if the text isn't the admin's code. */
export async function joinGroup(own: Code, adminText: string, viaText = false, testing: Pick<JoinOptions, 'join' | 'welcomeWait' | 'protocol' | 'onMissing'> & { openDb?: (group: string) => MembersDatabase } = {}): Promise<Joining | null> {
  const scanned = readPairLink(adminText)
  if (!scanned) return null
  const { openDb, ...options } = testing
  const admin = pairLink(scanned)
  if (own.nonce?.admin !== admin) own.nonce = { admin, value: newJoinNonce() }
  const side = await startJoining(own.phone, { own: own.pair, scanned, byText: viaText, nonce: own.nonce.value, ...options }, openDb)
  const problem = side.intro.then(async (intro): Promise<'already-here' | 'other-group' | null> => {
    if (own.group !== null) return intro.group === own.group ? null : 'other-group'
    return (await holdsGroup(intro.group)) ? 'already-here' : null
  })
  return {
    check: side.check,
    compare: side.compare,
    intro: side.intro,
    problem,
    refused: side.refused,
    stopped: side.stopped,
    expired: side.expired,
    outdated: side.outdated,
    stop: side.stop,
    // Also the user's Cancel: a welcome that is waited for is given up at once (so `confirm` ends and forgets the new keys, and the admin is told), and the room is left in the background.
    close: async () => {
      side.giveUp()
      await side.close().catch(() => {})
    },
    async confirm() {
      if (await problem) return false
      // New keys are kept for the group the admin named right before `go`, so that no list is taken without them; they are forgotten again if the joining then fails.
      const { group } = await side.intro
      const fresh = own.group === null
      if (fresh && !(await keepGroupPhone(group, own.phone))) {
        // Keys are there already. Without a list for the group on this phone they are the leftovers of a joining that did not finish (the app was closed while it waited for the
        // welcome), which nothing names: they are replaced. With a list they are the phone's own, and stay. The rare case that goes wrong: another window of the app is joining the
        // same group at this very moment, between keeping its keys and taking the welcome; its keys are then taken for leftovers here, and that window ends without a way in (re-review N6).
        if (await holdsGroup(group)) return false
        note('joining', 'leftover keys replaced')
        await forgetGroupPhone(group)
        if (!(await keepGroupPhone(group, own.phone))) return false
      }
      const joined = await side.confirm().then(() => side.done, () => null)
      if (!joined) {
        // Not joined: the new keys belong to no group, unless a list for it got in after all.
        if (fresh && !(await holdsGroup(group))) await forgetGroupPhone(group)
        return false
      }
      chooseGroup(membersDatabaseName(joined.group))
      joined.db.close()
      return true
    },
  }
}

export interface Adding {
  /** The check code of both codes and both nonces, once the new device is in the room and has revealed its nonce. */
  check: Promise<string>
  /** Either side got the other's code as text: the two people compare the check codes, and the admin says `matched` before the new device is told the group. Known with `check`. */
  compare: Promise<boolean>
  /** The two people said the codes match: the new device is told the group's name and the admin's. */
  matched: () => Promise<void>
  /** The device in the room, once it has said hello: its status on the list. */
  status: Promise<Status>
  /** The device's person said yes. */
  confirmed: Promise<unknown>
  /** The new device's person stopped: the check codes differ. */
  stopped: Promise<void>
  /** The room's time is up: nothing will come (not the new device's doing). */
  expired: Promise<void>
  /** The new device runs another protocol version: nothing is gone on with. Which of the two is the older one: this device or the other. */
  outdated: Promise<'this' | 'other'>
  /** This side stops (the check codes differ): the new device is told. */
  stop: () => Promise<void>
  /** Adds a new device to the list (asks for the passkey if the group has any), and sends it the group. A server needs its `label` and has no player. */
  add: (pick: { kind: PhoneKind; player: string; newPlayer: string; label: string; relabel?: { id: string; label: string }; remove?: string[] }) => Promise<void>
  /** A listed device that was away: sends it what it lacks. */
  catchUp: () => Promise<void>
  close: () => Promise<void>
}

/** The admin's side: null if the text isn't the new device's code. */
export async function addDevice(own: Code, deviceText: string, groupName: string, adminName: string, viaText = false): Promise<Adding | null> {
  const scanned = readPairLink(deviceText)
  const list = await currentList(db)
  if (!scanned || !list) return null
  const phone = await openPhone()
  const side = await startAdminJoining(db, phone, session.link, { keys: phone.keys, own: own.pair, scanned, byText: viaText, intro: { group: list.group, groupName, adminName } })
  /** The player made for "+ New player", kept for a second try: a failed Add must not make a second guest of the same name. */
  let made: { name: string; id: string } | null = null
  /** The new device stopped, or this side was closed: no guest is made for it any more (bug hunt J7). */
  let halted = false
  void Promise.race([side.stopped, side.expired]).then(() => (halted = true))
  return {
    check: side.candidate.then(found => found.check),
    compare: side.candidate.then(found => found.compare),
    matched: side.introduce,
    status: side.candidate.then(found => found.status),
    confirmed: side.went,
    stopped: side.stopped,
    expired: side.expired,
    outdated: side.outdated,
    stop: side.stop,
    // A new player is made first, as the admin's own record: a guest, until this device is on the list for them.
    add: async ({ kind, player, newPlayer, label, relabel, remove }) => {
      const passkey = await passkeyFor(db)
      // The list's `name` is the player's name, what the group page shows (a server's is its label); the new device types nothing.
      const name = kind === 'server' ? label : newPlayer || ((await db.players.get(player))?.name ?? '')
      if (kind !== 'server' && newPlayer && made?.name !== newPlayer) {
        if (halted) throw new Error(DEVICE_STOPPED)
        made = { name: newPlayer, id: (await guestWithoutDevice(newPlayer)) ?? (await create(db, 'players', { name: newPlayer })) }
      }
      const id = kind === 'server' ? '' : newPlayer && made ? made.id : player
      await side.add({ player: id, name, kind, label, relabel, remove }, passkey)
    },
    catchUp: side.catchUp,
    close: side.close,
  }
}

/** A guest of this name that has no device and does not use the app: a second try, or a new start, takes it instead of making another (bug hunt J7). */
async function guestWithoutDevice(name: string): Promise<string | null> {
  const [players, list] = [await db.players.toArray(), await currentList(db)]
  const find = mergeFinder(players)
  return players.find(player => player.name === name && !player.deletedAt && !player.mergedInto && !usesApp(player.id, players) && !list?.phones.some(listed => find(listed.player) === find(player.id)))?.id ?? null
}

/** The devices the list gives this player, with their labels, when they were added and whether they never got the group: when a second one is added, the admin labels both. `own`: this phone (the admin's), which can't be removed. */
export async function devicesOf(player: string): Promise<{ id: string; label: string; added: number; noGroup: boolean; own: boolean }[]> {
  const [list, players, mine] = [await currentList(db), await db.players.toArray(), (await openPhone()).id]
  const find = mergeFinder(players)
  const without = list ? withoutGroup(list.group) : []
  return (list?.phones ?? []).filter(phone => phone.kind === 'device' && find(phone.player) === find(player)).map(({ id, label, added }) => ({ id, label, added, noGroup: without.includes(id), own: id === mine }))
}

/** Whether the group's list names a passkey, so that adding a device asks for the lock. */
export async function groupHasPasskey(): Promise<boolean> {
  return ((await currentList(db))?.admin.passkeys.length ?? 0) > 0
}

/**
 * A removed device joins again: it leaves the open group, which takes its keys with it (a removed phone's id can't be listed again), and the screen starts the app anew on the
 * join page, where the next joining makes new keys. The group's data on this phone goes too; the screens say so first.
 */
export const joinAgain = (): Promise<void> => leaveOpenGroup(db)

// --- Files ---

/** The group's file as text: its backup, and what goes through a messenger. */
export const groupFile = (): Promise<string> => exportMembersFile(db)

/** Reads a file into this group; throws `FileProblem` in words. If it brought a new secret, the connection moves to its room. */
export async function openGroupFile(text: string): Promise<{ lists: number; edits: number; forged: number }> {
  const done = await importMembersFile(db, await openPhone(), text)
  if (done.secret !== null) void session.link?.moveToNewestSecret()
  else if (done.fresh.length > 0) void session.link?.share(done.fresh).catch(() => {})
  return done
}
