import { afterEach, expect, it, vi } from 'vitest'
import { GROUP_ID } from '../core/records'
import { create, edit } from './edit'
import { renameGroup, readGroup } from './group'
import { signEdit } from '../crypto/edit'
import { bodyOf } from '../crypto/list'
import { signList } from '../crypto/list-accept'
import { freshStart } from './fresh-start'
import { replayEdits, takeEditsChecked, takeList } from './members-store'
import { takeSnapshot } from './snapshots'
import { at, group, send } from './test-phones'

afterEach(() => vi.useRealTimers())

it('stamps an edit later than what it replaces, also when this phone’s clock is behind', async () => {
  const { ben, ids } = await group()
  at('18:00')
  const id = await create(ben, 'decks', { player: ids.ben, commander: 'Tide' })
  await edit(ben, id, { label: 'one' })
  at('17:30')
  await edit(ben, id, { label: 'two' })
  expect((await ben.decks.get(id))?.label).toBe('two')
  const times = (await replayEdits(ben)).filter(({ record }) => record === id).map(({ time }) => time).sort()
  expect(new Set(times).size).toBe(3)
})

it('refuses a value that no phone would take, and what is not a record', async () => {
  const { ben, ids } = await group()
  await expect(create(ben, 'decks', { player: ids.ben, commander: 'Tide', bracket: 9 })).rejects.toThrow('bracket')
  await expect(edit(ben, 'decks/nowhere', { label: 'x' })).rejects.toThrow('doesn\'t exist')
  await expect(edit(ben, 'nonsense', {} as never)).rejects.toThrow('isn\'t a record')
})

it('signs what it makes: the edit says who made it, and the record’s id names the same phone', async () => {
  const { ben, ids } = await group()
  const id = await create(ben, 'decks', { player: ids.ben, commander: 'Tide' })
  const [edited] = (await replayEdits(ben)).filter(({ record }) => record === id)
  expect(edited.signer).toBe((await ben.phone)!.id)
  expect(id.startsWith(`decks/${edited.signer}.`)).toBe(true)
  expect(edited.create).toBe(true)
})

it('lets only the admin’s device name the group, and says who the others’ edits are refused for', async () => {
  const { ben, anna } = await group()
  await renameGroup(ben, 'Saturday table')
  expect((await readGroup(ben))).toMatchObject({ name: 'Saturday table', admin: true })
  expect(await readGroup(anna)).toMatchObject({ admin: false })
  await expect(edit(anna, GROUP_ID, { name: 'Mine' })).rejects.toThrow('Only the owner')
})

it('makes a deck for a guest, but not for a player who uses the app, on anyone’s phone', async () => {
  const { ben, ids } = await group()
  const guest = await create(ben, 'players', { name: 'Finn' })
  await create(ben, 'decks', { player: guest, commander: 'Tide' })
  await expect(create(ben, 'decks', { player: ids.anna, commander: 'Tide' })).rejects.toThrow('Only the owner')
})

it('says so when this phone isn’t in a group, or isn’t on the list any more', async () => {
  const { ben, anna } = await group()
  const gone = new (ben.constructor as typeof import('./database').Database)(crypto.randomUUID(), ben.phone)
  await expect(create(gone, 'players', { name: 'Nobody' })).rejects.toThrow('in no group')
  expect(await readGroup(anna)).toMatchObject({ removed: false })
})

// Review F3: an edit that can't count must not steer the timing of anyone's edits.
it('F3: a far-ahead edit stored by a member does not make the owner’s later edits of that record not count', async () => {
  at('12:00')
  const { ben, anna, ids } = await group()
  const deckId = await create(anna, 'decks', { player: ids.anna, commander: 'Tide' })
  await send(anna, ben)
  const list = (await ben.list.get('current'))!.list
  const sign = async (time: number) => JSON.parse(JSON.stringify(await signEdit((await ben.phone)!.keys, { group: list.group, record: deckId, time, fields: { label: 'x' } })))
  // Years ahead: not even stored. Three days ahead: stored, counts only once its time has come, and meanwhile steers nothing.
  expect((await takeEditsChecked(anna, [await sign(8_000_000_000_000_000)])).stored).toBe(0)
  expect((await takeEditsChecked(anna, [await sign(Date.now() + 3 * 24 * 3600 * 1000)])).stored).toBe(1)
  await edit(anna, deckId, { label: 'Mine' })
  expect((await anna.decks.get(deckId))?.label).toBe('Mine')
  const annaId = list.phones.find(({ player }) => player === ids.anna)!.id
  const times = (await replayEdits(anna)).filter(({ record, signer }) => record === deckId && signer === annaId).map(({ time }) => time)
  expect(Math.max(...times)).toBeLessThan(Date.now() + 1000)
})

it('F3: an edit is dated no earlier than this phone was added, even if its clock is behind the admin’s (by less than the hour that an edit may be ahead)', async () => {
  at('12:00')
  const { ben, anna, ids } = await group()
  const mine = (await anna.list.get('current'))!.list.phones.find(({ player }) => player === ids.anna)!
  at('11:30')
  const id = await create(anna, 'players', { name: 'Anna 2' })
  const edited = (await replayEdits(anna)).find(({ record }) => record === id)!
  expect(edited.time).toBeGreaterThanOrEqual(mine.added)
  expect(await anna.players.get(id)).toBeDefined()
  expect(ben).toBeDefined()
})

it('F3: an edit that is taken but does not count is refused with a message, and not kept', async () => {
  at('12:00')
  const { ben, anna, ids } = await group()
  const deckId = await create(anna, 'decks', { player: ids.anna, commander: 'Tide' })
  await send(anna, ben)
  const snapshot = await takeSnapshot(ben, Date.now()).then(async () => (await ben.snapshots.toArray())[0])
  // A restore whose cutoff is half an hour ahead of this phone's clock (as if this phone's clock were behind the admin's): everything this phone signs now is before the
  // cutoff. A restore caps its cutoff (review F2) and a list more than MAX_AHEAD ahead is held back, so the list is made with the cutoff set by hand.
  const start = (await freshStart(ben, { snapshot: snapshot.at }, Date.now()))!
  await takeList(ben, await signList({ ...start.body, cutoff: Date.now() + 30 * 60 * 1000 }, (await ben.phone)!.keys, null))
  await send(ben, anna)
  const before = await anna.edits.count()
  await expect(edit(anna, deckId, { label: 'Late' })).rejects.toThrow('clock')
  await expect(create(anna, 'decks', { player: ids.anna, commander: 'New' })).rejects.toThrow('clock')
  expect(await anna.edits.count()).toBe(before)
  expect(bodyOf((await anna.list.get('current'))!.list).cutoff).toBeGreaterThan(Date.now())
})
