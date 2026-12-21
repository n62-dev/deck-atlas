import { expect, it, vi } from 'vitest'
import { newPairCode, pairLink } from './crypto/joining'
import { addDevice } from './members-app'

/** A failed Add with "+ New player" and a second try: one guest of that name, not two (bug hunt H5). Everything the joining needs is made up here. */

const made: string[] = []
const adds: string[] = []

vi.mock('./db/database', () => ({ db: { name: 'deck-atlas' }, openPhone: async () => ({ id: 'phone-1', keys: {}, publicKeys: {} }) }))
vi.mock('./db/members-database', () => ({ currentList: async () => ({ group: 'made-up-group' }), groupOfDatabase: () => 'made-up-group', membersDatabaseName: () => 'x', MembersDatabase: class {} }))
vi.mock('./db/edit', () => ({ create: async (_: unknown, __: string, fields: { name: string }) => (made.push(fields.name), `players/${made.length}`) }))
vi.mock('./members-passkeys', () => ({ passkeyFor: async () => null, proofOf: undefined, rpId: () => 'localhost' }))
vi.mock('./members-link', () => ({ session: { link: null } }))
vi.mock('./members-admin', () => ({
  startAdminJoining: async () => ({
    candidate: new Promise(() => {}), went: new Promise(() => {}), stopped: new Promise(() => {}), introduce: async () => {}, stop: async () => {}, close: async () => {}, catchUp: async () => {},
    // The first try fails (the new device was not there), the second works.
    add: async ({ player }: { player: string }) => {
      adds.push(player)
      if (adds.length === 1) throw new Error('The new device is on the list but didn’t get the group.')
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
