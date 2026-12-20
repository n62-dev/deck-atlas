import { beforeAll, expect, it } from 'vitest'
import { toBase64Url } from './bytes'
import { bodyOf, nextList, type MemberList } from './list'
import { acceptList, signList } from './list-accept'
import { makeUpGroup, sent } from './made-up-list'
import { MembersDatabase } from '../db/members-database'
import { firstList, takeList } from '../db/members-store'

// Norman, 2026-12-20: admin passkeys are optional. With none on the list the phone held, the admin phone's signature is enough; with one or two, an assertion
// from one of them is needed for every admin action, also to remove the last, and always the passkeys of the list the phone holds count, never the new one's.

let g: Awaited<ReturnType<typeof makeUpGroup>>
let plain: MemberList
let withKey: MemberList
const keyOf = (passkey: { spki: Uint8Array<ArrayBuffer> }) => toBase64Url(passkey.spki)

beforeAll(async () => {
  g = await makeUpGroup()
  plain = await signList({ ...g.body, admin: { ...g.body.admin, passkeys: [] } }, g.ada.keys, null)
  withKey = await g.signAsAdmin(g.body)
})

const device = (list: MemberList, changes: Parameters<typeof nextList>[1] = {}, keys = g.ada.keys) => signList(nextList(bodyOf(list), changes), keys, null)
const take = (current: MemberList | null, raw: unknown) => acceptList(current, sent(raw))

it('takes a list with no passkeys on the admin phone’s signature alone, as the first list and as every next one', async () => {
  expect(plain.signatures.passkey).toBeUndefined()
  expect(await take(null, plain)).not.toBeNull()
  const second = await device(plain, { kept: ['a'] })
  expect(await take(plain, second)).not.toBeNull()
  expect(await take(second, await device(second, { kept: ['b'] }))).not.toBeNull()
})

it('still needs the admin phone’s own signature, from the admin phone, when there are no passkeys', async () => {
  const next = await device(plain)
  expect(await take(plain, { ...next, signatures: {} })).toBeNull()
  expect(await take(plain, await device(plain, {}, g.ben.keys))).toBeNull()
  expect(await take(plain, { ...next, kept: ['changed'] })).toBeNull()
  // A passkey assertion from some key doesn't stand in for it.
  expect(await take(plain, { ...next, signatures: { passkey: (await g.signAsAdmin(nextList(bodyOf(plain), {}))).signatures.passkey } })).toBeNull()
})

it('refuses a list that has passkeys when the admin phone signs alone', async () => {
  expect(await take(withKey, await device(withKey))).toBeNull()
  expect(await take(withKey, await device(withKey, { kept: ['a'] }))).toBeNull()
  expect(await take(withKey, await g.signAsAdmin(nextList(bodyOf(withKey), {})))).not.toBeNull()
})

it('refuses removing the last passkey without an assertion, and takes it with one, after which the phone alone is enough', async () => {
  const none = { admin: { ...withKey.admin, passkeys: [] } }
  expect(await take(withKey, await device(withKey, none))).toBeNull()
  const removed = await g.signAsAdmin(nextList(bodyOf(withKey), none), g.keyA)
  expect(await take(withKey, removed)).not.toBeNull()
  expect(await take(removed, await device(removed, { kept: ['a'] }))).not.toBeNull()
})

it('adds the first passkey on the phone’s signature alone, and from then on needs it', async () => {
  const added = await device(plain, { admin: { ...plain.admin, passkeys: [keyOf(g.keyA)] } })
  expect(await take(plain, added)).not.toBeNull()
  expect(await take(added, await device(added))).toBeNull()
  expect(await take(added, await g.signAsAdmin(nextList(bodyOf(added), {}), g.keyA))).not.toBeNull()
  // The list that adds it is checked by the passkeys of the list before it, not its own: signing it with the new key adds nothing.
  expect(await take(plain, await signList(nextList(bodyOf(plain), { admin: { ...plain.admin, passkeys: [keyOf(g.keyA)] } }), g.ada.keys, g.keyA.assert))).not.toBeNull()
})

it('is the same in the database: a group with no passkeys takes lists on the phone’s signature, and one with a passkey does not', async () => {
  const [open, locked] = [new MembersDatabase(crypto.randomUUID()), new MembersDatabase(crypto.randomUUID())]
  expect(await firstList(open, sent(plain))).not.toBeNull()
  expect(await firstList(locked, sent(withKey))).not.toBeNull()
  expect(await takeList(open, sent(await device(plain, { kept: ['a'] })))).not.toBeNull()
  expect(await takeList(locked, sent(await device(withKey, { kept: ['a'] })))).toBeNull()
})
