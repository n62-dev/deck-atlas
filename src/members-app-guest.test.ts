import { expect, it, vi } from 'vitest'
import { newPairCode, pairLink } from './crypto/joining'
import { addDevice } from './members-app'

/** A failed Add with "+ New player" and a second try: one guest of that name, not two (bug hunt H5). Everything the joining needs is made up here. */

const made: string[] = []
const adds: string[] = []
/** The players the made-up database holds, and the phones of the made-up list. */
let players: { id: string; name: string; deletedAt: number | null; mergedInto: string | null; phones: Record<string, boolean> }[] = []
let listed: { player: string }[] = []
let failFirst = true
let stopNow: () => void = () => {}

vi.mock('./db/database', () => ({ db: { name: 'deck-atlas', players: { toArray: async () => players } }, openPhone: async () => ({ id: 'phone-1', keys: {}, publicKeys: {} }) }))
vi.mock('./db/members-database', () => ({ currentList: async () => ({ group: 'made-up-group', phones: listed }), groupOfDatabase: () => 'made-up-group', membersDatabaseName: () => 'x', MembersDatabase: class {} }))
vi.mock('./db/edit', () => ({ create: async (_: unknown, __: string, fields: { name: string }) => (made.push(fields.name), `players/${made.length}`) }))
vi.mock('./members-passkeys', () => ({ passkeyFor: async () => null, proofOf: undefined, rpId: () => 'localhost' }))
vi.mock('./members-link', () => ({ session: { link: null } }))
vi.mock('./members-admin', () => ({
  startAdminJoining: async () => ({
    candidate: new Promise(() => {}), went: new Promise(() => {}), stopped: new Promise<void>(done => (stopNow = done)), expired: new Promise(() => {}), introduce: async () => {}, stop: async () => {}, close: async () => {}, catchUp: async () => {},
    // The first try fails (the new device was not there), the second works.
    add: async ({ player }: { player: string }) => {
      adds.push(player)
      if (failFirst && adds.length === 1) throw new Error('The new device is on the list but didn’t get the group.')
    },
  }),
}))

it('keeps the guest it made for "+ New player" across a failed Add, and makes a new one only for another name', async () => {
  const device = pairLink(newPairCode({ suite: 1 }, 'A'.repeat(43)))
  const adding = (await addDevice({ pair: newPairCode({ suite: 1 }, 'B'.repeat(43)), text: '', phone: {} as never, group: null }, device, 'Friday table', 'Ada'))!
  const pick = { kind: 'device' as const, player: '', label: '' }
  await expect(adding.add({ ...pick, newPlayer: 'Tobin' })).rejects.toThrow()
  await adding.add({ ...pick, newPlayer: 'Tobin' })
  expect(made).toEqual(['Tobin'])
  expect(adds).toEqual(['players/1', 'players/1'])
  // Another name is another guest.
  await adding.add({ ...pick, newPlayer: 'Tilda' })
  expect(made).toEqual(['Tobin', 'Tilda'])
})

const open = async () => {
  const device = pairLink(newPairCode({ suite: 1 }, 'A'.repeat(43)))
  return (await addDevice({ pair: newPairCode({ suite: 1 }, 'B'.repeat(43)), text: '', phone: {} as never, group: null }, device, 'Friday table', 'Ada'))!
}
const guest = (id: string, name: string, phones: Record<string, boolean> = {}) => ({ id, name, deletedAt: null, mergedInto: null, phones })

it('J7: makes no guest once the new device has stopped, and a new start takes the guest of that name that has no device instead of making another', async () => {
  failFirst = false
  made.length = adds.length = 0
  players = []
  listed = []
  const pick = { kind: 'device' as const, player: '', label: '', newPlayer: 'Tobin' }
  // The device stopped while the admin was at the passkey request: no guest.
  const stopped = await open()
  stopNow()
  await new Promise(resolve => setTimeout(resolve, 0))
  await expect(stopped.add(pick)).rejects.toThrow()
  expect(made).toEqual([])
  expect(adds).toEqual([])
  // A guest of that name, with no device: used, not made again. One with a device, or one that uses the app: not.
  players = [guest('players/tobin', 'Tobin'), guest('players/tilda', 'Tilda'), guest('players/finn', 'Finn', { phone: true })]
  listed = [{ player: 'players/tilda' }]
  const adding = await open()
  await adding.add(pick)
  expect(made).toEqual([])
  expect(adds.at(-1)).toBe('players/tobin')
  await adding.add({ ...pick, newPlayer: 'Tilda' })
  await adding.add({ ...pick, newPlayer: 'Finn' })
  expect(made).toEqual(['Tilda', 'Finn'])
})
