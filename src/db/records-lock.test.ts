import { afterEach, expect, it, vi } from 'vitest'
import type { StartingFile } from '../core/starting-file'
import { STARTING_FORMAT } from '../core/starting-file'
import { signEdit } from '../crypto/edit'
import { currentList } from './members-database'
import { readRecords, takeEditsChecked } from './members-store'
import { keptForNewDevice } from './fresh-start'
import { startGroup } from './start-group'
import { addDevice, aPhone, at, group, send } from './test-phones'
import { create, edit } from './edit'
import { bodyOf, addPhone, wireKeys } from '../crypto/list'
import { signList } from '../crypto/list-accept'
import { takeList } from './members-store'

/**
 * Review F4 (docs/members-fix-a.md): once a player has a device, what others sign about their records counts only if the admin kept it, whatever its date. Adding the
 * player's first device keeps the current winners of their records, so honest history stays. Made-up phones only.
 */

afterEach(() => vi.useRealTimers())

const labelOf = async (db: Parameters<typeof readRecords>[0], id: string) => (await readRecords(db, 'decks')).find(row => row.id === id)?.label

it('F4: a member who backdates an edit to before the owner’s device was added can’t take the deck or rename the player; the history from before stays', async () => {
  at('12:00')
  const { ben, ids } = await group()
  // Ben (the admin) makes a guest Isolde and her deck; Cleo-like member Gorge is already on the list. Then Isolde's first device is added.
  const isolde = await create(ben, 'players', { name: 'Isolde' })
  const tide = await create(ben, 'decks', { player: isolde, commander: 'Made-up Commander', label: 'Tide' })
  await edit(ben, tide, { label: 'Fixed by Ben' })
  const [gorgeMade, before] = [await aPhone(), Date.now()]
  const gorge = await addDevice(ben, ids.gorge, 'Gorge', gorgeMade)
  const phone = await addDevice(ben, isolde, 'Isolde')
  const list = (await currentList(ben))!
  // What Ben did for her is kept; nothing else is added.
  expect(list.kept.length).toBeGreaterThanOrEqual(3)
  const added = list.phones.find(({ player }) => player === isolde)!.added
  // Gorge signs, dated after his own device was added but before hers.
  const stolen = await signEdit((await gorge.phone)!.keys, { group: list.group, record: tide, time: added - 1, fields: { player: ids.gorge, label: 'Stolen' } })
  const renamed = await signEdit((await gorge.phone)!.keys, { group: list.group, record: isolde, time: added - 1, fields: { name: 'Renamed' } })
  expect((await takeEditsChecked(ben, [JSON.parse(JSON.stringify(stolen)), JSON.parse(JSON.stringify(renamed))])).stored).toBe(2)
  expect(await labelOf(ben, tide)).toBe('Fixed by Ben')
  expect((await ben.decks.get(tide))?.player).toBe(isolde)
  expect((await ben.players.get(isolde))?.name).toBe('Isolde')
  // Her own later edit still counts.
  await edit(phone, tide, { label: 'Mine' })
  expect(before).toBeLessThan(added)
  expect(await labelOf(phone, tide)).toBe('Mine')
})

it('F4: a guest’s records stay everyone’s until the first device is added, and adding a second device keeps nothing more', async () => {
  at('12:00')
  const { ben, anna, ids } = await group()
  const guest = await create(ben, 'players', { name: 'Caspian' })
  const deck = await create(ben, 'decks', { player: guest, commander: 'Made-up Commander' })
  await edit(ben, deck, { label: 'one' })
  await send(ben, anna)
  await edit(anna, deck, { label: 'two' })
  await send(anna, ben)
  const [kept] = [await keptForNewDevice(ben, guest)]
  expect(kept).toHaveLength(3)
  await addDevice(ben, guest, 'Caspian')
  // Now it has a device: nothing more to keep, and a server keeps nothing.
  expect(await keptForNewDevice(ben, guest)).toEqual([])
  expect(await keptForNewDevice(ben, `servers/x`)).toEqual([])
  expect(await labelOf(ben, deck)).toBe('two')
  expect(ids.anna).toBeDefined()
})

it('F4 (move day): the starting file’s records are kept, so after everyone has scanned in, a member’s backdated edit of anybody’s deck counts for nothing', async () => {
  at('12:00')
  const fields = { createdAt: 0, deletedAt: null, mergedInto: null }
  const file: StartingFile = {
    format: STARTING_FORMAT, suite: 1, records: [
      { id: 'group/this', time: 1, fields: { name: 'Old table' } },
      { id: 'players/wren', time: 1, fields: { name: 'Wren', ...fields } },
      { id: 'players/isolde', time: 1, fields: { name: 'Isolde', ...fields } },
      { id: 'decks/tide', time: 1, fields: { player: 'players/isolde', commander: 'Krenko', secondCommander: '', label: 'Tide', bracket: null, mix: null, deckUrl: '', description: '', deletedAt: null, goneAt: null, mergedInto: null } },
    ],
  }
  const { db: wren } = await startGroup({ phone: await aPhone(), groupName: 'x', myName: '', origin: 'https://atlas.example', rpId: 'atlas.example', passkeys: [], file, me: 'players/wren' })
  const attacker = await addDevice(wren, 'players/wren', 'Wren 2')
  const isolde = await addDevice(wren, 'players/isolde', 'Isolde')
  const [list, attackerId] = [(await currentList(wren))!, (await attacker.phone)!.id]
  // Dated after the attacker's device was added, before Isolde's: the window the review used.
  const [mine, hers] = [list.phones.find(({ id }) => id === attackerId)!, list.phones.find(({ player }) => player === 'players/isolde')!]
  const stolen = await signEdit((await attacker.phone)!.keys, { group: list.group, record: 'decks/tide', time: Math.max(mine.added, hers.added - 1), fields: { player: 'players/wren', label: 'Stolen' } })
  expect((await takeEditsChecked(wren, [JSON.parse(JSON.stringify(stolen))])).stored).toBe(1)
  expect(await labelOf(wren, 'decks/tide')).toBe('Tide')
  await edit(isolde, 'decks/tide', { label: 'Mine' })
  expect(await labelOf(wren, 'decks/tide')).toBe('Tide')
  expect(await labelOf(isolde, 'decks/tide')).toBe('Mine')
})

it('F4: the admin’s add puts the winners in the same list that adds the device', async () => {
  at('12:00')
  const { ben } = await group()
  const guest = await create(ben, 'players', { name: 'Caspian' })
  const made = await aPhone()
  const list = (await currentList(ben))!
  const keep = await keptForNewDevice(ben, guest)
  const body = addPhone(bodyOf(list), { id: made.id, keys: wireKeys(made.publicKeys), player: guest, name: 'Caspian', kind: 'device', label: '', added: Date.now() }, keep)
  const taken = (await takeList(ben, await signList(body, (await ben.phone)!.keys, null)))!
  expect(taken.kept).toEqual(expect.arrayContaining(keep))
  expect(taken.kept.length).toBe(list.kept.length + keep.length)
})
