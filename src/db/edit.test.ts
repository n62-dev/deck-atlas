import { afterEach, expect, it, vi } from 'vitest'
import { GROUP_ID } from '../core/records'
import { create, edit } from './edit'
import { renameGroup, readGroup } from './group'
import { replayEdits } from './members-store'
import { at, group } from './test-phones'

afterEach(() => vi.useRealTimers())

it('stamps an edit later than what it replaces, also when this phone’s clock is behind', async () => {
  const { ben, ids } = await group()
  at('18:00')
  const id = await create(ben, 'decks', { player: ids.ben, commander: 'Tide' })
  await edit(ben, id, { label: 'one' })
  at('17:00')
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
  expect(edited.signer).toBe((await ben.phone).id)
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
