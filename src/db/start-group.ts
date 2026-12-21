import { newRecordId } from '../core/record-ids'
import type { StartingFile } from '../core/starting-file'
import { GROUP_ID } from '../core/records'
import { toBase64Url } from '../crypto/bytes'
import { makeGift } from '../crypto/gift'
import { bodyOf, nextList, wireKeys, type AdminPasskey, type ListBody } from '../crypto/list'
import { provePossession, signList, type PasskeySigner } from '../crypto/list-accept'
import { makeRecoveryKeys, newRecoveryCode } from '../crypto/recovery'
import { newGroupSecret } from '../crypto/secret'
import { Database } from './database'
import { create } from './edit'
import { membersDatabaseName } from './members-database'
import { firstList, takeEdits, takeList } from './members-store'
import { putSecret } from './members-sync'
import type { Phone } from './own-phone'
import { startingEdits } from './starting-edits'

/**
 * Starting a group (docs/members-design.md sections 4 and 7): this phone becomes the admin. It makes the group's id, its recovery code, its first list (this phone, the
 * recovery key, nothing kept but what a starting file brings), its first secret and its first records; the passkey, if there is one, is added to the list as
 * the first admin action (adding the first needs the phone's signature alone). The recovery code is returned once: the screen shows it, and nothing keeps it.
 */

/** A group's id: random, and never changes. */
export const newGroupId = (): string => toBase64Url(crypto.getRandomValues(new Uint8Array(16)))

export interface StartOptions {
  phone: Phone
  /** The group's id, when the caller needs it before the group exists (to keep the phone's keys for it first). Made here if absent. */
  group?: string
  groupName: string
  myName: string
  /** The page's origin and host name, which the passkey was made for. */
  origin: string
  rpId: string
  /** The passkeys made before (`createPasskey`), one or two: the device's own, or security keys with the names the admin typed. None: the admin starts without one. */
  passkeys: AdminPasskey[]
  /** Asks one of those passkeys to answer a challenge: each has to prove that it is held before it is listed (review F13). Needed when there are passkeys. */
  prove?: (key: AdminPasskey) => PasskeySigner
  /** A starting file read with `readStartingFile`, whose records become the group's first edits. Its group name, if it has one, is the group's. */
  file?: StartingFile | null
  /** With a file: the player in it this phone belongs to; absent: a new player with `myName`. */
  me?: string
  now?: number
}

export interface Started {
  /** The new group's database (open). */
  db: Database
  /** The recovery code, to show once. */
  code: string
}

export async function startGroup({ phone, group = newGroupId(), groupName, myName, origin, rpId, passkeys, prove, file = null, me, now = Date.now() }: StartOptions): Promise<Started> {
  const [code, suite] = [newRecoveryCode(), phone.keys.suite]
  const [recovery, starting] = [await makeRecoveryKeys(suite, code, group), file && await startingEdits(file, group)]
  if (file && !starting) throw new RangeError('This file is for a suite this app does not know')
  if (me !== undefined && !file?.records.some(record => record.id === me)) throw new RangeError('That player is not in the file')
  const player = me ?? newRecordId('players', phone.id)
  // The phone's name on the list is the player's, which with a file is the one in it.
  const deviceName = myName || String(file?.records.find(record => record.id === me)?.fields.name ?? '')

  const body: ListBody = {
    suite, group, term: 0, version: 1, lowestSuite: suite,
    admin: { phone: phone.id, passkeys: [], origin, rpId },
    recovery: { keys: wireKeys(recovery.keys), box: recovery.box },
    phones: [{ id: phone.id, keys: wireKeys(phone.publicKeys), player, name: deviceName, kind: 'device', label: '', added: now }],
    removed: [], kept: starting?.kept ?? [], dropped: [],
  }
  // The passkeys go in the second list (adding the first needs the phone's signature alone); each answers its challenge before anything is made.
  const withKeys = nextList(body, { admin: { ...body.admin, passkeys } })
  if (passkeys.length > 0) await provePossession(passkeys, prove, withKeys)
  const db = new Database(membersDatabaseName(group), Promise.resolve(phone))
  let list = await firstList(db, await signList(body, phone.keys, null), now)
  if (!list) throw new Error('The first list was not taken')
  if (passkeys.length > 0) {
    list = await takeList(db, await signList(withKeys, phone.keys, null), now)
    if (!list) throw new Error('The passkey was not taken')
  }
  const secret = newGroupSecret(1)
  await putSecret(db, secret, await makeGift({ keys: phone.keys, list: bodyOf(list), secret, to: [phone.id], forRecovery: true }), now)
  if (starting) await takeEdits(db, starting.edits, now)
  if (me === undefined) await create(db, 'players', { name: myName, createdAt: now }, player)
  if (!starting?.edits.some(edit => edit.record === GROUP_ID)) await create(db, 'group', { name: groupName })
  return { db, code }
}
