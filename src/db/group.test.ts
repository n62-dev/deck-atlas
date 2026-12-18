import { afterEach, expect, it, vi } from 'vitest'
import { create } from './edit'
import { changeMe, chooseMe, joinGroup, leaveGroup, readGroup, readGroupName, renameGroup, startGroup } from './group'
import { aPhone, at, exchange, fakeStorage, group, send } from './test-phones'

afterEach(() => vi.useRealTimers())

it('reads the group for the screens: its name, who you are, and everyone to choose from by name', async () => {
  const phone = aPhone()
  expect(await readGroup(phone)).toBeNull()

  await startGroup(phone, 'key', 'Friday table', 'Ben')
  const gorge = await create(phone, 'players', { name: 'Gorge' })
  await create(phone, 'players', { name: 'Anna' })
  await create(phone, 'players', { name: 'Left long ago', deletedAt: 1 })
  expect(await readGroup(phone)).toMatchObject({
    own: { key: 'key' }, name: 'Friday table', me: { name: 'Ben' }, players: [{ name: 'Anna' }, { name: 'Ben' }, { name: 'Gorge' }],
  })

  // Ben was added twice, and merged into the other one.
  await phone.players.update((await phone.getOwn())!.me!, { mergedInto: gorge })
  expect(await readGroup(phone)).toMatchObject({ me: { name: 'Gorge' }, players: [{ name: 'Anna' }, { name: 'Gorge' }] })
})

it('starts a group with its name and its first player, or not at all', async () => {
  const phone = aPhone()
  await expect(startGroup(phone, 'key', ' ', 'Ben')).rejects.toThrow("group can't have this name.")
  expect(await readGroup(phone)).toBeNull()
  await expect(startGroup(phone, 'key', 'Friday table', '')).rejects.toThrow()
  expect(await readGroup(phone)).toBeNull()
  await startGroup(phone, 'key', 'Friday table', 'Ben')
  expect(await phone.group.toArray()).toMatchObject([{ id: 'group/this', name: 'Friday table', edits: { name: { byOwner: false } } }])
})

it('has the name once the group’s data has arrived on a phone that joined', async () => {
  const [wren, tobin] = [aPhone(), aPhone()]
  await startGroup(wren, 'key', 'Friday table', 'Wren')
  await joinGroup(tobin, 'key')
  expect(await readGroupName(tobin)).toBeNull()
  await send(wren, tobin)
  expect(await readGroupName(tobin)).toBe('Friday table')
})

it('lets everyone rename the group, also whoever didn’t start it, and the newest name wins on every phone', async () => {
  const { ben, anna, gorge } = await group()
  at('20:00')
  await renameGroup(anna, 'Tuesday pod')
  await exchange(anna, ben)
  expect(await readGroupName(ben)).toBe('Tuesday pod')

  // Gorge and Ben rename it at the same time, without a connection; Ben's is a minute later.
  at('21:00')
  await renameGroup(gorge, 'Gorge’s table')
  at('21:01')
  await renameGroup(ben, 'Friday table')
  await exchange(gorge, ben)
  await exchange(anna, ben)
  for (const phone of [ben, anna, gorge]) expect(await readGroupName(phone)).toBe('Friday table')
  await expect(renameGroup(ben, 'x'.repeat(41))).rejects.toThrow("group can't have this name.")
})

it('knows its own old alias after leaving and joining again, and other phones’ answers still count (E4-5)', async () => {
  const { ben, anna, gorge, ids } = await group()
  // Gorge's phone and a second phone of Anna's (one person, several phones): Anna is on 2 phones besides Ben's.
  const annasTablet = aPhone()
  await joinGroup(annasTablet, 'key')
  await send(ben, annasTablet)
  await chooseMe(annasTablet, ids.anna)
  await send(annasTablet, ben)
  expect((await readGroup(ben))?.otherPhones.get(ids.anna)).toBe(2)

  // Anna's phone leaves and joins again: its old answer stays in the group's data, but it is this phone's, not another.
  const storage = fakeStorage()
  await leaveGroup(anna, storage)
  await joinGroup(anna, 'key')
  await send(ben, anna)
  expect((await readGroup(anna, storage))?.otherPhones.get(ids.anna)).toBe(1)
  expect((await readGroup(anna, fakeStorage()))?.otherPhones.get(ids.anna)).toBe(2)

  // Taking Anna again takes the old answer back, for every phone; the tablet's stays.
  await chooseMe(anna, ids.anna, storage)
  await send(anna, ben)
  expect((await readGroup(ben))?.otherPhones.get(ids.anna)).toBe(2)
  await send(ben, gorge)
  expect((await readGroup(gorge))?.otherPhones.get(ids.anna)).toBe(2)
  expect((await readGroup(anna, storage))?.otherPhones.get(ids.anna)).toBe(1)
  expect((await readGroup(annasTablet))?.otherPhones.get(ids.anna)).toBe(1)
})

it('after an alias change, leaving and joining again, no phone counts this phone’s earlier answers, whoever they were for (E1-1)', async () => {
  const { ben, anna, gorge, ids } = await group()
  const storage = fakeStorage()
  const counts = async (phone: typeof ben, kept = fakeStorage()) => Object.fromEntries((await readGroup(phone, kept))!.otherPhones)

  // Anna's phone changes to Gorge (one person, several phones), then back: only its standing answer counts on Ben's phone.
  await changeMe(anna, { player: ids.gorge }, storage)
  await send(anna, ben)
  expect(await counts(ben)).toEqual({ [ids.gorge]: 2 })
  await changeMe(anna, { player: ids.anna }, storage)
  await send(anna, ben)
  expect(await counts(ben)).toEqual({ [ids.anna]: 1, [ids.gorge]: 1 })

  // It leaves, joins again and takes someone new, Esra: Anna's old answer is no other phone there, and then no phone counts it.
  await leaveGroup(anna, storage)
  await joinGroup(anna, 'key')
  await send(ben, anna)
  expect(await counts(anna, storage)).toEqual({ [ids.ben]: 1, [ids.gorge]: 1 })
  await changeMe(anna, { name: 'Esra' }, storage)
  await send(anna, ben)
  await send(ben, gorge)
  const esra = (await anna.getOwn())!.me!
  expect(await counts(ben)).toEqual({ [ids.gorge]: 1, [esra]: 1 })
  expect(await counts(gorge)).toEqual({ [ids.ben]: 1, [esra]: 1 })

  // Ben's and Gorge's answers still count.
  expect(await counts(anna, storage)).toEqual({ [ids.ben]: 1, [ids.gorge]: 1 })
})
