import { afterEach, expect, it, vi } from 'vitest'
import { create } from './edit'
import { joinGroup, readGroup, readGroupName, renameGroup, startGroup } from './group'
import { aPhone, at, exchange, group, send } from './test-phones'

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
