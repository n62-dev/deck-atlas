import { expect, it } from 'vitest'
import { create } from './edit'
import { readPeople } from './people'
import { aPhone, addDevice, aPhoneInNoGroup, group, send } from './test-phones'

it('lists the people once each by name, the admin marked, this phone’s person marked, and a server apart as a server', async () => {
  const { ben, anna, ids } = await group()
  // Anna gets a second device and the group a server: still one Anna, and no person for the server.
  await addDevice(ben, ids.anna, 'Anna', await aPhone())
  const server = await aPhone()
  await addDevice(ben, `servers/${server.id}`, 'Pi', server, { kind: 'server', label: 'Pi' })
  await send(ben, anna)
  const seen = (await readPeople(anna))!
  expect(seen.people.map(({ name, admin, me, phones }) => ({ name, admin, me, devices: phones.length }))).toEqual([
    { name: 'Anna', admin: false, me: true, devices: 2 },
    { name: 'Ben', admin: true, me: false, devices: 1 },
    { name: 'Gorge', admin: false, me: false, devices: 1 },
  ])
  expect(seen.servers).toEqual([{ id: server.id, label: 'Pi' }])
  expect(seen.adminName).toBe('Ben')
  expect(seen.removed).toEqual([])
})

it('is null without a group, and leaves out a guest, who has no device', async () => {
  expect(await readPeople(await aPhoneInNoGroup())).toBeNull()
  const { ben } = await group()
  await create(ben, 'players', { name: 'Guest' })
  expect((await readPeople(ben))!.people).toHaveLength(3) // Ben, Anna, Gorge
})
