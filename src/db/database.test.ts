import { Dexie } from 'dexie'
import { expect, it } from 'vitest'
import { Database } from './database'
import { readGroup, renameGroup } from './group'

it('opens a database from before the group’s name: players, decks and games are there, and no name', async () => {
  const name = crypto.randomUUID()
  const old = new Dexie(name)
  old.version(1).stores({ players: 'id', decks: 'id', games: 'id', own: 'id' })
  const edits = {}
  await old.table('own').add({ id: 'own', key: 'key', me: null, answer: null })
  await old.table('players').add({ id: 'players/ben', name: 'Ben', createdAt: 0, phones: {}, deletedAt: null, mergedInto: null, edits })
  await old.table('decks').add({ id: 'decks/a', player: 'players/ben', commander: 'Ember', edits })
  await old.table('games').add({ id: 'games/a', playedAt: 1, edits })
  old.close()

  const phone = new Database(name)
  expect(await readGroup(phone)).toMatchObject({ name: null, players: [{ name: 'Ben' }] })
  expect(phone.verno).toBe(3)
  expect([await phone.decks.count(), await phone.games.count(), await phone.group.count()]).toEqual([1, 1, 0])
  // A group without a name stays so: there is no way to name it, as every group gets one when it starts (docs/groups-design.md, section 6).
  await expect(renameGroup(phone, 'Friday table')).rejects.toThrow("doesn't exist")
})

it('opens a database from before decks could be deleted for good: every deck is still there, and none is', async () => {
  const name = crypto.randomUUID()
  const old = new Dexie(name)
  old.version(2).stores({ players: 'id', decks: 'id', games: 'id', own: 'id', group: 'id' })
  const edits = { commander: { time: 1, byOwner: false } }
  await old.table('decks').bulkAdd([
    { id: 'decks/a', player: 'players/ben', commander: 'Ember', deletedAt: null, mergedInto: null, edits },
    { id: 'decks/b', player: 'players/ben', commander: 'Tide', deletedAt: 5, mergedInto: null, edits },
  ])
  old.close()

  const phone = new Database(name)
  expect(await phone.decks.toArray()).toMatchObject([
    { id: 'decks/a', commander: 'Ember', deletedAt: null, goneAt: null, edits },
    { id: 'decks/b', commander: 'Tide', deletedAt: 5, goneAt: null, edits },
  ])
  expect(phone.verno).toBe(3)
})
