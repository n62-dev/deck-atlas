import { expect, it } from 'vitest'
import { toBase64Url } from './crypto/bytes'
import { listKey, makeUpPhone, sent } from './crypto/made-up-list'
import { makeUpPasskey } from './crypto/made-up-passkey'
import { devicesOf, previewFreshStart, readSnapshots, readWaiting } from './db/admin-panel'
import { currentList } from './db/members-database'
import { takeEdits, takeList } from './db/members-store'
import { takeSnapshot } from './db/snapshots'
import { adminFreshStart, adminRemove, adminSetPasskeys, adminSettleEdits } from './members-admin'
import { aWorld, NOW } from './members-test-world'

/** The admin panel's actions (docs/members-design.md sections 1, 4, 5): passkeys by name, waiting edits, Fresh start, and the device list. Made-up phones and keys only. */

const key = (passkey: { spki: Uint8Array }, name: string) => listKey(passkey, name)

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
  const added = await adminSetPasskeys(ada.db, ada.phone, [{ ...key(fresh, 'Passkey on this device'), id: toBase64Url(new Uint8Array([9])) }], null, NOW)
  await expect(adminSetPasskeys(ada.db, ada.phone, [], null, NOW)).rejects.toThrow('not taken')
  expect((await currentList(ada.db))!.admin.passkeys[0].id).toBe('CQ')
  // Another phone takes the list, as it arrives.
  for (const list of [one, none, added]) expect((await takeList(ben.db, sent(list), NOW))?.version).toBe(list.version)
})

it('refuses two keys with one name, whatever the case, and a third key', async () => {
  const w = await aWorld()
  const { ada } = w.phones
  const [a, b] = w.first.admin.passkeys
  await expect(adminSetPasskeys(ada.db, ada.phone, [a, { ...b, name: ' yubikey a ' }], w.g.keyA.assert, NOW)).rejects.toThrow('not taken')
  await expect(adminSetPasskeys(ada.db, ada.phone, [a, b, key(w.g.stranger, 'YubiKey C')], w.g.keyA.assert, NOW)).rejects.toThrow('not taken')
  // Switching kinds is adding the other kind, then removing the first.
  const both = await adminSetPasskeys(ada.db, ada.phone, [b, key(w.g.stranger, 'Passkey on this device')], w.g.keyA.assert, NOW)
  expect(both.admin.passkeys.map(({ name }) => name)).toEqual(['YubiKey B', 'Passkey on this device'])
  const device = await adminSetPasskeys(ada.db, ada.phone, [both.admin.passkeys[1]], w.g.keyB.assert, NOW)
  expect(device.admin.passkeys.map(({ name }) => name)).toEqual(['Passkey on this device'])
})

it('lists a removed device’s waiting edits, one row for each device, and keeps or drops them all together with the passkey', async () => {
  const w = await aWorld(['cleo', 'xena'])
  const { ada } = w.phones
  await adminRemove(ada.db, ada.phone, [w.phones.xena.made.id], w.g.keyA.assert, NOW)
  expect(await readWaiting(ada.db)).toEqual([])
  // What a removed device made that the admin did not have, held as signed edits (nothing brings them yet: see docs/members-m6b-admin.md).
  const game = await w.signed('xena', `games/${w.phones.xena.made.id}.1`, 5_000_000, { playedAt: 1 }, true)
  const deck = await w.signed('xena', w.deck('xena'), 5_000_001, { commander: 'X' }, true)
  await ada.db.edits.bulkPut([game, deck].map((edit, at) => ({ ...edit, id: `waiting-${at}` })))
  const [row] = await readWaiting(ada.db)
  expect(row.device).toBe(w.phones.xena.made.id)
  expect(row.name).toBe('Xena')
  expect(row.kinds).toEqual({ games: 1, decks: 1, players: 0 })
  expect(row.last).toBe(5_000_001)

  await expect(adminSettleEdits(ada.db, ada.phone, row.ids, false, null, NOW)).rejects.toThrow('not taken')
  const dropped = await adminSettleEdits(ada.db, ada.phone, row.ids, false, w.g.keyB.assert, NOW)
  expect(dropped.dropped).toEqual(['waiting-0', 'waiting-1'])
  expect(await readWaiting(ada.db)).toEqual([])
  // Keeping is the other list change: the ids go into `kept`.
  const kept = await adminSettleEdits(ada.db, ada.phone, ['one', 'two'], true, w.g.keyA.assert, NOW)
  expect(kept.kept).toEqual(expect.arrayContaining(['one', 'two']))
})

it('shows what a Fresh start from a snapshot would take back, by kind with names, and signs it', async () => {
  const w = await aWorld()
  const { ada } = w.phones
  await takeEdits(ada.db, [await w.makePlayer('ada', 'Ada', 1_000_000_000_000)], NOW)
  await takeSnapshot(ada.db, NOW)
  await takeEdits(ada.db, [await w.makeDeck('ada', 1_000_000_000_001)], NOW)
  const [snapshot] = await readSnapshots(ada.db)
  expect(await previewFreshStart(ada.db, {}, NOW)).toMatchObject({ games: 0, decks: 0, players: 0, names: [] })
  const preview = (await previewFreshStart(ada.db, { snapshot }, NOW))!
  expect(preview).toMatchObject({ decks: 1, players: 0, games: 0 })
  expect(preview.names).toEqual(['Deck Made-up Commander'])
  expect(await previewFreshStart(ada.db, { snapshot: 123 }, NOW)).toBeNull()
  await expect(adminFreshStart(ada.db, ada.phone, { snapshot }, null, NOW)).rejects.toThrow('not taken')
  const list = (await adminFreshStart(ada.db, ada.phone, { snapshot }, w.g.keyA.assert, NOW))!
  expect(list.cutoff).toBe(NOW)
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
