import { beforeAll, expect, it } from 'vitest'
import { phoneId, publicKeysOf } from './keys'
import { addPhone, bodyOf, listHash, MAX_LABEL, nextList, readList, serverPlayer, wireKeys, type MemberList } from './list'
import { acceptList } from './list-accept'
import { makeUpGroup, makeUpPhone, sent } from './made-up-list'
import { makePhoneKeys } from './keys'
import { SUITES } from './suite'

// Norman, 2026-12-20: each listed device has a kind (`device`, or `server` for an always-on helper like the Pi, a full member that is no person) and a
// label for telling a player's devices apart. Both are in the signed body, so the list's hash covers them.

let g: Awaited<ReturnType<typeof makeUpGroup>>
let first: MemberList
beforeAll(async () => {
  g = await makeUpGroup()
  first = await g.signAsAdmin(g.body)
})

/** The first list with Ben's entry changed, as a sender might make it up. */
const withBen = (changes: Record<string, unknown>) => {
  const raw = sent(first) as { phones: Record<string, unknown>[] }
  raw.phones = raw.phones.map(phone => phone.id === g.ben.id ? { ...phone, ...changes } : phone)
  return raw
}

it('reads a kind and a label on every device, with `device` and an empty label as the plain case', async () => {
  const list = (await readList(sent(first)))!
  expect(list.phones.map(({ kind, label }) => [kind, label])).toEqual([['device', ''], ['device', '']])
  expect((await readList(withBen({ label: 'tablet' })))!.phones.find(({ id }) => id === g.ben.id)!.label).toBe('tablet')
})

it('refuses a device without a kind or label, with another kind, or with a label that is not plain text of at most 20 characters', async () => {
  const { kind: _, ...noKind } = first.phones[0]
  const { label: __, ...noLabel } = first.phones[0]
  expect(await readList({ ...(sent(first) as object), phones: [noKind, first.phones[1]] })).toBeNull()
  expect(await readList({ ...(sent(first) as object), phones: [noLabel, first.phones[1]] })).toBeNull()
  for (const kind of ['phone', 'Device', '', null, 1, 'server ']) expect(await readList(withBen({ kind }))).toBeNull()
  expect(MAX_LABEL).toBe(20)
  expect(await readList(withBen({ label: 'x'.repeat(20) }))).not.toBeNull()
  for (const label of ['x'.repeat(21), ' tablet', 'tablet ', 'a\nb', 'a\tb', 'a\u0000b', 'a\u200Bb', 'a\u202Eb', '\uFEFFa', 'a\u2028b', 5, null]) expect(await readList(withBen({ label }))).toBeNull()
  // Emoji, accents and other scripts are fine, also a joined emoji.
  for (const label of ['📱', 'Küche', 'タブレット', '👩‍💻']) expect((await readList(withBen({ label })))!.phones.length).toBe(2)
})

it('has the kind and label in the signed body: the hash changes, and a changed one is not signed', async () => {
  const [plain, labelled] = [await listHash(g.body), await listHash(nextList(g.body, {}))]
  expect(plain).not.toBe(labelled)
  const phones = g.body.phones.map(phone => phone.id === g.ben.id ? { ...phone, label: 'tablet' } : phone)
  expect(await listHash({ ...g.body, phones })).not.toBe(await listHash(g.body))
  const next = await g.signAsAdmin(nextList(bodyOf(first), {}))
  const changed = sent(next) as { phones: Record<string, unknown>[] }
  changed.phones[0] = { ...changed.phones[0], label: 'changed' }
  expect(await acceptList(first, changed)).toBeNull()
  changed.phones[0] = { ...changed.phones[0], label: '', kind: 'server' }
  expect(await acceptList(first, changed)).toBeNull()
})

it('lists a server as a full member that is no person: its player is made up, it is never the admin, and no device may take that player', async () => {
  const pi = await makeUpPhone('Norman’s Pi', 5, 1, { kind: 'server' })
  expect(pi.entry.player).toBe(serverPlayer(pi.id))
  const next = await g.signAsAdmin(addPhone(bodyOf(first), pi.entry))
  expect((await acceptList(first, sent(next)))!.phones.find(({ id }) => id === pi.id)).toMatchObject({ kind: 'server', label: 'Pi' })
  // A server with a person's player, a device with the made-up player, and a server as admin are all refused.
  for (const entry of [{ ...pi.entry, player: g.ada.entry.player }, { ...pi.entry, kind: 'device' as const }]) {
    expect(await readList(sent(await g.signAsAdmin(addPhone(bodyOf(first), entry))))).toBeNull()
  }
  // A server has to have a label (Norman, 2026-12-20); a device may have none.
  expect(pi.entry.label).toBe('Pi')
  expect(await readList(sent(await g.signAsAdmin(addPhone(bodyOf(first), { ...pi.entry, label: '' }))))).toBeNull()
  expect(await readList(sent(await g.signAsAdmin(addPhone(bodyOf(first), { ...pi.entry, label: ' ' }))))).toBeNull()
  const asAdmin = nextList(bodyOf(first), { phones: [...first.phones, pi.entry], admin: { ...first.admin, phone: pi.id } })
  expect(await readList(sent(await g.signAsAdmin(asAdmin)))).toBeNull()
})

it('has a connection key in a phone’s id and public keys when the suite has one, and in suite 1 the ids are as they were', async () => {
  const keys = await makePhoneKeys(1)
  const publicKeys = await publicKeysOf(keys)
  expect(Object.keys(wireKeys(publicKeys))).toEqual(['suite', 'sign', 'seal'])
  SUITES[2] = { id: 2, curve: 'P-384', hash: 'SHA-384', order: 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFC7634D81F4372DDF581A0DB248B0A77AECEC196ACCC52973n }
  try {
    const two = await makeUpPhone('Suite two', 5, 2)
    expect(Object.keys(two.entry.keys)).toContain('connection')
    const read = (phones: unknown[]) => readList({ ...(sent(first) as object), phones })
    expect(await read([...first.phones, two.entry].sort((a, b) => (a.id < b.id ? -1 : 1)))).not.toBeNull()
    // A suite with a connection key has to give it; the id commits to it; a suite without one may not.
    const { connection: _, ...without } = two.entry.keys
    expect(await read([...first.phones, { ...two.entry, keys: without }])).toBeNull()
    const other = await publicKeysOf(await makePhoneKeys(2))
    expect(await phoneId({ ...(await publicKeysOf(two.keys)), connection: other.connection })).not.toBe(two.id)
    expect(await read([...first.phones, { ...first.phones[0], keys: { ...first.phones[0].keys, connection: two.entry.keys.connection } }])).toBeNull()
  } finally {
    delete SUITES[2]
  }
})
