import { Dexie } from 'dexie'
import { expect, it } from 'vitest'
import { Database, NO_GROUP } from './database'
import { hasOldGroup, leaveOpenGroup, listGroups, removeEmpty, settleOpenGroup } from './groups'
import { startGroup } from './start-group'
import { aPhone, fakeStorage } from './test-phones'

const start = async (name: string, phone = aPhone()) => (await startGroup({ phone: await phone, groupName: name, myName: 'Ben', origin: 'https://atlas.example', rpId: 'atlas.example', passkey: null })).db

it('lists the groups on the phone by name, and not an empty database, another app’s, an old group’s or one without a list', async () => {
  const phone = await aPhone()
  const [one, two] = [await start('Friday table', Promise.resolve(phone)), await start('Another table', Promise.resolve(phone))]
  await new Database('deck-atlas-members-empty', Promise.resolve(phone)).open()
  const old = new Dexie('deck-atlas')
  old.version(1).stores({ players: 'id' })
  await old.open()
  const groups = await listGroups(new Database(one.name, Promise.resolve(phone)))
  expect(groups.map(group => [group.name, group.alias, group.open])).toEqual([['Another table', 'Ben', false], ['Friday table', 'Ben', true]])
  expect(groups.find(group => group.open)?.database).toBe(one.name)
  expect(two.name).not.toBe(one.name)
})

it('opens the first group that exists when the chosen one is gone, and says to start anew', async () => {
  const phone = Promise.resolve(await aPhone())
  const kept = await start('Kept table', phone)
  const storage = { setItem: (key: string, value: string) => void (chosen = value) }
  let chosen = ''
  expect(await settleOpenGroup(kept, storage)).toBe(false)
  const gone = new Database(NO_GROUP, phone)
  expect(await settleOpenGroup(gone, storage)).toBe(true)
  expect(chosen).toMatch(/^deck-atlas-members-/)
})

it('removes databases a start left without a list, never the open one nor one with a list', async () => {
  const phone = Promise.resolve(await aPhone())
  const open = await start('Open table', phone)
  const left = new Database('deck-atlas-members-left-over', phone)
  await left.open()
  left.close()
  await removeEmpty(open)
  const names = await Dexie.getDatabaseNames()
  expect(names).toContain(open.name)
  expect(names).not.toContain('deck-atlas-members-left-over')
})

it('leaves the open group: its database, running game and last table go, and another group opens next', async () => {
  const phone = Promise.resolve(await aPhone())
  const [one, two] = [await start('A table', phone), await start('B table', phone)]
  const storage = fakeStorage({ [`${one.name}-running-game`]: 'x', [`${one.name}-last-table`]: 'x' })
  await leaveOpenGroup(one, storage)
  expect(await Dexie.exists(one.name)).toBe(false)
  expect(await Dexie.exists(two.name)).toBe(true)
  expect(Object.keys(storage.items)).toEqual(['deck-atlas-open-group'])
  expect(storage.getItem('deck-atlas-open-group')).toMatch(/^deck-atlas-members-/)
  expect(storage.getItem('deck-atlas-open-group')).not.toBe(one.name)
})

it('knows a group of the old format, and only then: `deck-atlas` or `deck-atlas-<16 hex>` with an own row; it opens and changes nothing', async () => {
  expect(await hasOldGroup()).toBe(false)
  const empty = new Dexie('deck-atlas')
  empty.version(1).stores({ players: 'id', own: 'id' })
  await empty.open()
  expect(await hasOldGroup()).toBe(false)
  await empty.table('own').add({ id: 'own', key: 'made-up', me: null, answer: null })
  empty.close()
  expect(await hasOldGroup()).toBe(true)
  const again = new Dexie('deck-atlas')
  await again.open()
  expect(await again.table('own').count()).toBe(1)
  again.close()
})
