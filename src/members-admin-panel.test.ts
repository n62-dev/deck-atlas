import { expect, it } from 'vitest'
import { toBase64Url, type Bytes } from './crypto/bytes'
import { listKey, makeUpPhone, sent } from './crypto/made-up-list'
import { makeUpPasskey, type MadeUpPasskey } from './crypto/made-up-passkey'
import { bodyOf, type AdminPasskey } from './crypto/list'
import { devicesOf, previewFreshStart, readRemoved, readSnapshots } from './db/admin-panel'
import { currentList } from './db/members-database'
import { takeEdits, takeList } from './db/members-store'
import { takeSnapshot } from './db/snapshots'
import { adminFreshStart, adminRemove, adminSetPasskeys } from './members-admin'
import { aWorld, at, NOW } from './members-test-world'

/** The admin panel's actions (docs/members-design.md sections 1, 4, 5): passkeys by name, Fresh start, and the device list. Made-up phones and keys only. */

const key = (passkey: { spki: Uint8Array }, name: string) => listKey(passkey, name)
/** What asks a new key to answer (the app's `proofOf`): the made-up passkey that holds it. */
const proof = (...held: MadeUpPasskey[]) => (listed: AdminPasskey) => held.find(({ spki }) => toBase64Url(spki) === listed.key)!.assert

it('removes a passkey with one of the listed ones, the last too, and adds the first on the phone alone; the list the phone holds decides, never the new one', async () => {
  const w = await aWorld()
  const { ada, ben } = w.phones
  const [a, b] = w.first.admin.passkeys
  // Without an assertion nothing changes, and a key that is not listed is no answer.
  await expect(adminSetPasskeys(ada.db, ada.phone, [a], null, NOW)).rejects.toThrow('not taken')
  await expect(adminSetPasskeys(ada.db, ada.phone, [a], w.g.stranger.assert, NOW)).rejects.toThrow('not taken')
  const one = await adminSetPasskeys(ada.db, ada.phone, [a], w.g.keyB.assert, NOW)
  expect(one.admin.passkeys).toEqual([a])
  expect(b.name).toBe('YubiKey B')
  // The key that was removed no longer signs; the last one is removed with itself.
  await expect(adminSetPasskeys(ada.db, ada.phone, [], w.g.keyB.assert, NOW)).rejects.toThrow('not taken')
  const none = await adminSetPasskeys(ada.db, ada.phone, [], w.g.keyA.assert, NOW)
  expect(none.admin.passkeys).toEqual([])
  // Now the phone's signature is enough, to add the first, and then it is needed again.
  const fresh = await makeUpPasskey('https://atlas.example', 'atlas.example')
  const added = await adminSetPasskeys(ada.db, ada.phone, [{ ...key(fresh, 'Passkey on this device'), id: toBase64Url(new Uint8Array([9])) }], null, NOW, proof(fresh))
  await expect(adminSetPasskeys(ada.db, ada.phone, [], null, NOW)).rejects.toThrow('not taken')
  expect((await currentList(ada.db))!.admin.passkeys[0].id).toBe('CQ')
  // Another phone takes the list, as it arrives.
  for (const list of [one, none, added]) expect((await takeList(ben.db, sent(list), NOW))?.version).toBe(list.version)
})

it('refuses two keys with one name, whatever the case, and a third key', async () => {
  const w = await aWorld()
  const { ada } = w.phones
  const [a, b] = w.first.admin.passkeys
  await expect(adminSetPasskeys(ada.db, ada.phone, [a, { ...b, name: ' yubikey a ' }], w.g.keyA.assert, NOW, proof(w.g.keyA, w.g.keyB))).rejects.toThrow('not taken')
  await expect(adminSetPasskeys(ada.db, ada.phone, [a, b, key(w.g.stranger, 'YubiKey C')], w.g.keyA.assert, NOW, proof(w.g.stranger))).rejects.toThrow('not taken')
  // Switching kinds is adding the other kind, then removing the first.
  const both = await adminSetPasskeys(ada.db, ada.phone, [b, key(w.g.stranger, 'Passkey on this device')], w.g.keyA.assert, NOW, proof(w.g.stranger))
  expect(both.admin.passkeys.map(({ name }) => name)).toEqual(['YubiKey B', 'Passkey on this device'])
  const device = await adminSetPasskeys(ada.db, ada.phone, [both.admin.passkeys[1]], w.g.keyB.assert, NOW)
  expect(device.admin.passkeys.map(({ name }) => name)).toEqual(['Passkey on this device'])
})

it('F1: what a removed device signs after its removal is not stored, not passed on and counts for nothing; there are no waiting edits to add or drop', async () => {
  const w = await aWorld(['cleo', 'xena'])
  const { ada } = w.phones
  await adminRemove(ada.db, ada.phone, [w.phones.xena.made.id], w.g.keyA.assert, NOW)
  const game = await w.signed('xena', `games/${w.phones.xena.made.id}.1`, 5_000_000, { playedAt: 1 }, true)
  const deck = await w.signed('xena', w.deck('xena'), 5_000_001, { commander: 'X' }, true)
  expect(await takeEdits(ada.db, [game, deck], NOW)).toBe(0)
  expect((await ada.db.edits.toArray()).filter(edit => edit.signer === w.phones.xena.made.id && edit.time >= 5_000_000)).toEqual([])
  // Her keys stay on the list, so that she can't come back and her line identity is known.
  expect((await currentList(ada.db))!.removed.map(({ id }) => id)).toEqual([w.phones.xena.made.id])
  expect((await readRemoved(ada.db)).map(({ id, at }) => [id, at])).toEqual([[w.phones.xena.made.id, NOW]])
})

it('shows what a Fresh start from a snapshot would take back, by kind with names, and signs it', async () => {
  const w = await aWorld()
  const { ada } = w.phones
  await takeEdits(ada.db, [await w.makePlayer('ada', 'Ada', at(1))], NOW)
  await takeSnapshot(ada.db, NOW)
  await takeEdits(ada.db, [await w.makeDeck('ada', at(2))], NOW)
  const [snapshot] = await readSnapshots(ada.db)
  expect(await previewFreshStart(ada.db, {}, NOW)).toMatchObject({ games: 0, decks: 0, players: 0, names: [] })
  const preview = (await previewFreshStart(ada.db, { snapshot }, NOW))!
  expect(preview).toMatchObject({ decks: 1, players: 0, games: 0 })
  expect(preview.names).toEqual(['Deck Made-up Commander'])
  expect(await previewFreshStart(ada.db, { snapshot: 123 }, NOW)).toBeNull()
  await expect(adminFreshStart(ada.db, ada.phone, { snapshot }, null, NOW)).rejects.toThrow('not taken')
  const list = (await adminFreshStart(ada.db, ada.phone, { snapshot }, w.g.keyA.assert, NOW))!
  // Just after the newest edit held, not the clock (review F2).
  expect(list.cutoff).toBe(at(2) + 1)
})

it('a Fresh start from a snapshot that is older than a member’s player says how many listed devices have no player in it (round 2 tester, r2-1)', async () => {
  const w = await aWorld()
  const { ada } = w.phones
  await takeEdits(ada.db, [await w.makePlayer('ada', 'Ada', at(1))], NOW)
  await takeSnapshot(ada.db, NOW)
  await takeEdits(ada.db, [await w.makePlayer('ben', 'Ben', at(2))], NOW)
  const [snapshot] = await readSnapshots(ada.db)
  expect((await previewFreshStart(ada.db, {}, NOW))!.lost).toBe(0)
  expect((await previewFreshStart(ada.db, { snapshot }, NOW))!.lost).toBe(1)
})

it('lists every device, the admin’s first, with a label only for a player with two or more devices (and always for a server)', async () => {
  const w = await aWorld(['cleo'])
  const { ada } = w.phones
  const second = await makeUpPhone('Ben’s tablet', 2, 1, { label: 'tablet' })
  const server = await makeUpPhone('Pi', 3, 1, { kind: 'server', label: 'hall' })
  const own = (await currentList(ada.db))!
  const entries = [...own.phones, { ...second.entry, player: own.phones.find(({ name }) => name === 'Ben’s phone')!.player, label: 'tablet' }, server.entry]
  const { nextList, bodyOf } = await import('./crypto/list')
  await takeList(ada.db, sent(await w.g.signAsAdmin(nextList(bodyOf(own), { phones: entries }))), NOW)
  const rows = await devicesOf(ada.db, w.phones.ada.made.id, NOW)
  expect(rows[0]).toMatchObject({ name: 'Ada’s phone', own: true, label: '' })
  expect(rows.find(({ name }) => name === 'Ben’s tablet')!.label).toBe('tablet')
  expect(rows.find(({ name }) => name === 'Ben’s phone')!.label).toBe('')
  expect(rows.find(({ server }) => server)).toMatchObject({ name: 'Pi', label: 'hall' })
  expect(rows.every(({ awaySince }) => awaySince === null)).toBe(true)
})

it('lists a new passkey only after it has answered the new list’s challenge: a key that does not, or that another key answers for, is refused (review F13)', async () => {
  const w = await aWorld()
  const { ada } = w.phones
  const [a, b] = w.first.admin.passkeys
  const fresh = await makeUpPasskey('https://atlas.example', 'atlas.example')
  const newKey = key(fresh, 'Passkey on this device')
  // No proof, a proof from the wrong key, or one that fails to answer.
  await expect(adminSetPasskeys(ada.db, ada.phone, [a, newKey], w.g.keyA.assert, NOW)).rejects.toThrow('did not answer')
  await expect(adminSetPasskeys(ada.db, ada.phone, [a, newKey], w.g.keyA.assert, NOW, () => w.g.stranger.assert)).rejects.toThrow('did not answer')
  await expect(adminSetPasskeys(ada.db, ada.phone, [a, newKey], w.g.keyA.assert, NOW, () => () => Promise.reject(new Error('cancelled')))).rejects.toThrow('cancelled')
  expect((await currentList(ada.db))!.admin.passkeys).toEqual([a, b])
  // A key without user verification does not count either (the list's rule for every passkey).
  const unverified = await makeUpPasskey('https://atlas.example', 'atlas.example', { verified: false })
  await expect(adminSetPasskeys(ada.db, ada.phone, [a, key(unverified, 'Passkey on this device')], w.g.keyA.assert, NOW, proof(unverified))).rejects.toThrow('did not answer')
  // The key that holds it is listed. Removing keys needs no proof.
  const added = await adminSetPasskeys(ada.db, ada.phone, [a, newKey], w.g.keyA.assert, NOW, proof(fresh))
  expect(added.admin.passkeys).toEqual([a, newKey])
  expect((await adminSetPasskeys(ada.db, ada.phone, [newKey], w.g.keyA.assert, NOW)).admin.passkeys).toEqual([newKey])
})

it('two admin actions at once run one after the other, and one whose list changed while the passkey was asked for is refused (review F5)', async () => {
  const w = await aWorld(['cleo'])
  const { ada } = w.phones
  const [a] = w.first.admin.passkeys
  // Without the lock both would be signed from version 1 and one would be refused, or the phones would split.
  const [removed, passkeys] = await Promise.all([
    adminRemove(ada.db, ada.phone, [w.phones.cleo.made.id], w.g.keyA.assert, NOW),
    adminSetPasskeys(ada.db, ada.phone, [a], w.g.keyA.assert, NOW),
  ])
  const v = w.first.version
  expect([removed!.version, passkeys.version].sort()).toEqual([v + 1, v + 2])
  expect((await currentList(ada.db))!.version).toBe(v + 2)
  // A list from another phone arrives while the lock is asked for: the action says so, and signs nothing.
  const during = async (challenge: Bytes) => {
    await takeList(ada.db, sent(await w.g.signAsAdmin({ ...bodyOf((await currentList(ada.db))!), version: 9 })), NOW)
    return w.g.keyA.assert(challenge)
  }
  await expect(adminSetPasskeys(ada.db, ada.phone, [], during, NOW)).rejects.toThrow('The list changed. Try again.')
  expect((await currentList(ada.db))!.version).toBe(9)
})
