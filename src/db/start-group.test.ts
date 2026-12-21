import { afterEach, expect, it, vi } from 'vitest'
import type { StartingFile } from '../core/starting-file'
import { STARTING_FORMAT } from '../core/starting-file'
import { toBase64Url } from '../crypto/bytes'
import { currentList, membersDatabaseName } from './members-database'
import { openRecoveryKeys } from '../crypto/recovery'
import { makeUpPasskey } from '../crypto/made-up-passkey'
import { Database } from './database'
import { readGroup } from './group'
import { newestSecret } from './members-sync'
import { startGroup } from './start-group'
import { aPhone, at } from './test-phones'
import { readDeckList } from './deck-list'

afterEach(() => vi.useRealTimers())

const options = async () => ({ phone: await aPhone(), groupName: 'Friday table', myName: 'Ben', origin: 'https://atlas.example', rpId: 'atlas.example', passkeys: [] })

it('starts a group: this phone is the admin, with its player, the group’s name, a secret and a recovery code that opens the recovery key', async () => {
  at('12:00')
  const { db, code } = await startGroup(await options())
  const [list, group] = [(await currentList(db))!, await readGroup(db)]
  expect(db.name).toBe(membersDatabaseName(list.group))
  expect(group).toMatchObject({ name: 'Friday table', admin: true, removed: false, me: { name: 'Ben' } })
  expect(list.admin.passkeys).toEqual([])
  expect(list.phones).toHaveLength(1)
  expect((await newestSecret(db))?.secret.number).toBe(1)
  expect(await openRecoveryKeys(code, list.group, list.recovery.box)).not.toBeNull()
  expect(await openRecoveryKeys('0000 0000 0000 0000 0000 0000 0000 0000', list.group, list.recovery.box)).toBeNull()
})

it('starts the group with the id it is given, so that the phone’s keys can be kept for it first', async () => {
  at('12:00')
  const { db } = await startGroup({ ...(await options()), group: 'a-group-made-before' })
  expect(db.name).toBe(membersDatabaseName('a-group-made-before'))
  expect((await currentList(db))!.group).toBe('a-group-made-before')
})

it('starts with the device’s own passkey, named by the app, as the first admin action on the phone’s signature alone', async () => {
  at('12:00')
  const key = await makeUpPasskey('https://atlas.example', 'atlas.example')
  const { db } = await startGroup({ ...(await options()), passkeys: [{ key: toBase64Url(key.spki), name: 'Passkey on this device' }], prove: () => key.assert })
  const list = (await currentList(db))!
  expect(list.admin.passkeys).toEqual([{ key: toBase64Url(key.spki), name: 'Passkey on this device' }])
  expect(list.version).toBe(2)
})

it('starts with two security keys, each with the name the admin typed and its credential id, and no device passkey', async () => {
  at('12:00')
  const [a, b] = [await makeUpPasskey('https://atlas.example', 'atlas.example'), await makeUpPasskey('https://atlas.example', 'atlas.example')]
  const passkeys = [{ key: toBase64Url(a.spki), name: 'YubiKey A', id: toBase64Url(new Uint8Array([1, 2, 3])) }, { key: toBase64Url(b.spki), name: 'YubiKey B', id: toBase64Url(new Uint8Array([4, 5, 6])) }]
  const { db } = await startGroup({ ...(await options()), passkeys, prove: ({ key }) => (key === passkeys[0].key ? a : b).assert })
  expect((await currentList(db))!.admin.passkeys).toEqual(passkeys)
})

it('lists a passkey only if it answers: without a proof, or with the answer of another key, the group is not started and nothing is left behind (review F13)', async () => {
  at('12:00')
  const [key, other] = [await makeUpPasskey('https://atlas.example', 'atlas.example'), await makeUpPasskey('https://atlas.example', 'atlas.example')]
  const passkeys = [{ key: toBase64Url(key.spki), name: 'YubiKey A', id: toBase64Url(new Uint8Array([1])) }]
  const before = (await indexedDB.databases()).length
  await expect(startGroup({ ...(await options()), passkeys })).rejects.toThrow('did not answer')
  await expect(startGroup({ ...(await options()), passkeys, prove: () => other.assert })).rejects.toThrow('did not answer')
  expect((await indexedDB.databases()).length).toBe(before)
})

it('starts from a starting file: the records are the first edits, and this phone picks who it is in the file or is new', async () => {
  at('12:00')
  const fields = { name: 'Wren', createdAt: 0, deletedAt: null, mergedInto: null }
  const file: StartingFile = {
    format: STARTING_FORMAT, suite: 1, records: [
      { id: 'group/this', time: 1, fields: { name: 'Old table' } },
      { id: 'players/wren', time: 1, fields },
      { id: 'decks/one', time: 1, fields: { player: 'players/wren', commander: 'Krenko', secondCommander: '', label: 'K', bracket: null, mix: null, deckUrl: '', description: '', deletedAt: null, goneAt: null, mergedInto: null } },
    ],
  }
  const picked = await startGroup({ ...(await options()), myName: '', file, me: 'players/wren' })
  expect(await readGroup(picked.db)).toMatchObject({ name: 'Old table', me: { id: 'players/wren' } })
  expect((await readDeckList(picked.db)).listed.map(({ deck }) => deck.id)).toEqual(['decks/one'])
  expect((await currentList(picked.db))!.kept).toHaveLength(3)

  const added = await startGroup({ ...(await options()), file })
  expect((await readGroup(added.db))?.me?.name).toBe('Ben')
  expect((await readGroup(added.db))?.players.map(player => player.name).sort()).toEqual(['Ben', 'Wren'])
  await expect(startGroup({ ...(await options()), file, me: 'players/nobody' })).rejects.toThrow('not in the file')
})

it('a phone that is on the list but keeps refusing the group’s newer lists is out of step, and not before (review F6)', async () => {
  at('12:00')
  const { db } = await startGroup(await options())
  expect(await readGroup(db)).toMatchObject({ removed: false, outOfStep: false })
  await db.list.update('current', { refused: 2 })
  expect((await readGroup(db))!.outOfStep).toBe(false)
  await db.list.update('current', { refused: 3 })
  expect(await readGroup(db)).toMatchObject({ removed: false, outOfStep: true })
})

it('a phone with no keys for its group is told apart from a removed one: its card says it lost its keys (re-review N6)', async () => {
  at('12:00')
  const { db } = await startGroup(await options())
  expect(await readGroup(db)).toMatchObject({ removed: false, lostKeys: false })
  const keyless = new Database(db.name, Promise.resolve(null))
  expect(await readGroup(keyless)).toMatchObject({ removed: true, lostKeys: true })
  keyless.close()
})
