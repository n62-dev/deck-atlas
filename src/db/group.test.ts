import { expect, it } from 'vitest'
import { create } from './edit'
import { readGroup, startGroup } from './group'
import { aPhone } from './test-phones'

it('reads the group for the screens: who you are, and everyone to choose from by name', async () => {
  const phone = aPhone()
  expect(await readGroup(phone)).toBeNull()

  await startGroup(phone, 'key', 'Ben')
  const gorge = await create(phone, 'players', { name: 'Gorge' })
  await create(phone, 'players', { name: 'Anna' })
  await create(phone, 'players', { name: 'Left long ago', deletedAt: 1 })
  expect(await readGroup(phone)).toMatchObject({ own: { key: 'key' }, me: { name: 'Ben' }, players: [{ name: 'Anna' }, { name: 'Ben' }, { name: 'Gorge' }] })

  // Ben was added twice, and merged into the other one.
  await phone.players.update((await phone.getOwn())!.me!, { mergedInto: gorge })
  expect(await readGroup(phone)).toMatchObject({ me: { name: 'Gorge' }, players: [{ name: 'Anna' }, { name: 'Gorge' }] })
})
