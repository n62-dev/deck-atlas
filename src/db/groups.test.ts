import { Dexie } from 'dexie'
import { afterEach, expect, it } from 'vitest'
import { Database, FIRST_GROUP, OPEN_GROUP_KEY } from './database'
import { create } from './edit'
import { joinGroup, LEFT_ANSWERS, readGroup, startGroup } from './group'
import { addGroup, chooseGroup, leaveOpenGroup, listGroups, placeFor, removeEmpty, settleOpenGroup } from './groups'
import { keyOf, LAST_TABLE_KEY, RUNNING_GAME_KEY } from './running-game'
import { fakeStorage } from './test-phones'

// Made up: group ids as the app makes them (16 hex digits), and keys that only have to differ.
const TUESDAY = `${FIRST_GROUP}-0123456789abcdef`
const SUNDAY = `${FIRST_GROUP}-fedcba9876543210`

afterEach(async () => {
  for (const name of await Dexie.getDatabaseNames()) await Dexie.delete(name)
})

it('lists the groups on the phone by name, and not an empty database, another app’s or one without a group yet', async () => {
  const first = new Database(FIRST_GROUP)
  expect(await listGroups(first)).toEqual([])
  await first.own.count() // opens it, as the app does on a phone in no group
  const trystero = new Dexie('trystero_identity_v1')
  trystero.version(1).stores({ keys: 'id' })
  await trystero.open()
  await addGroup(first, TUESDAY, into => startGroup(into, 'key T', 'Tuesday pod', 'Wren'))
  await addGroup(first, SUNDAY, into => joinGroup(into, 'key S'))
  await startGroup(first, 'key F', 'Friday table', 'Wren')
  expect(await listGroups(first)).toEqual([
    { database: FIRST_GROUP, key: 'key F', name: 'Friday table', alias: 'Wren', open: true },
    { database: TUESDAY, key: 'key T', name: 'Tuesday pod', alias: 'Wren', open: false },
    { database: SUNDAY, key: 'key S', name: null, alias: null, open: false },
  ])
})

it('joins or starts in the open database on a phone in no group, else in one of its own; a group it has already is opened, not copied', async () => {
  const first = new Database(FIRST_GROUP)
  expect(await placeFor(first, 'key F', '1111111111111111')).toEqual({ database: FIRST_GROUP, here: true })
  await joinGroup(first, 'key F')
  expect(await placeFor(first, 'key T', '0123456789abcdef')).toEqual({ database: TUESDAY, here: false })
  await addGroup(first, TUESDAY, into => joinGroup(into, 'key T'))
  expect(await placeFor(first, 'key T', '0123456789abcdef')).toMatchObject({ have: { database: TUESDAY } })
  expect(await placeFor(first, 'key F', '1111111111111111')).toMatchObject({ have: { database: FIRST_GROUP } })
  // Two groups stay apart: Tuesday pod's players are only in its database.
  await addGroup(first, TUESDAY, into => create(into, 'players', { name: 'Sorrel' }).then(() => {}))
  const tuesday = new Database(TUESDAY)
  expect((await readGroup(tuesday))?.players.map(player => player.name)).toEqual(['Sorrel'])
  expect((await readGroup(first))?.players).toEqual([])
  tuesday.close()
})

it('opens the first group that exists when the chosen one is gone', async () => {
  const first = new Database(FIRST_GROUP)
  await startGroup(first, 'key F', 'Friday table', 'Wren')
  const storage = fakeStorage()
  expect(await settleOpenGroup(first, storage)).toBe(false)

  const gone = new Database(SUNDAY)
  expect(await settleOpenGroup(gone, storage)).toBe(true)
  expect(storage.items).toEqual({ [OPEN_GROUP_KEY]: FIRST_GROUP })
  expect(await Dexie.getDatabaseNames()).not.toContain(SUNDAY)

  // A phone in no group stays so.
  await first.delete()
  expect(await settleOpenGroup(new Database(FIRST_GROUP), storage)).toBe(false)
})

it('removes databases a start left empty, never `deck-atlas`, never the open one, never one with an `own` row or anything else (E4-1)', async () => {
  const MONDAY = `${FIRST_GROUP}-00000000000000aa`
  const ORPHAN = `${FIRST_GROUP}-00000000000000bb`
  // `deck-atlas` empty, as on a phone in no group, and Tuesday pod open: both stay.
  const first = new Database(FIRST_GROUP)
  await first.own.count()
  const tuesday = new Database(TUESDAY)
  await tuesday.own.count()
  // A joined group whose data hasn't come (only its `own` row), a database with records but no `own` row, and one with nothing at all.
  await addGroup(tuesday, SUNDAY, into => joinGroup(into, 'key S'))
  const monday = new Database(MONDAY)
  await monday.players.add({ id: 'players/x' } as never)
  monday.close()
  const orphan = new Database(ORPHAN)
  await orphan.own.count()
  orphan.close()

  await removeEmpty(tuesday)
  expect((await Dexie.getDatabaseNames()).sort()).toEqual([FIRST_GROUP, SUNDAY, TUESDAY, MONDAY].sort())
  // The moved group's `deck-atlas`, whole, when another group is open.
  await startGroup(first, 'key F', 'Friday table', 'Wren')
  await removeEmpty(tuesday)
  expect(await readGroup(first)).toMatchObject({ own: { key: 'key F' }, name: 'Friday table', me: { name: 'Wren' } })
  expect(await Dexie.getDatabaseNames()).toContain(FIRST_GROUP)
})

it('leaves the open group: its database, running game and last table go, the other group and its keys stay and open next', async () => {
  const first = new Database(FIRST_GROUP)
  await startGroup(first, 'key F', 'Friday table', 'Wren')
  await addGroup(first, TUESDAY, into => startGroup(into, 'key T', 'Tuesday pod', 'Wren'))
  const tuesday = new Database(TUESDAY)
  const storage = fakeStorage({
    [RUNNING_GAME_KEY]: 'Friday’s game', [LAST_TABLE_KEY]: 'Friday’s table',
    [keyOf(RUNNING_GAME_KEY, TUESDAY)]: 'Tuesday’s game', [keyOf(LAST_TABLE_KEY, TUESDAY)]: 'Tuesday’s table',
  })
  chooseGroup(TUESDAY, storage)

  await leaveOpenGroup(tuesday, storage)
  expect(await Dexie.getDatabaseNames()).not.toContain(TUESDAY)
  expect(storage.items).toEqual({
    [RUNNING_GAME_KEY]: 'Friday’s game', [LAST_TABLE_KEY]: 'Friday’s table', [OPEN_GROUP_KEY]: FIRST_GROUP, [LEFT_ANSWERS]: expect.any(String),
  })
  expect(await listGroups(first)).toMatchObject([{ database: FIRST_GROUP, name: 'Friday table' }])

  await leaveOpenGroup(first, storage)
  expect(await listGroups(new Database(FIRST_GROUP))).toEqual([])
  expect(storage.items).toEqual({ [OPEN_GROUP_KEY]: FIRST_GROUP, [LEFT_ANSWERS]: expect.any(String) })
})

it('keeps the first group’s keys as they were, and gives another group keys of its own', () => {
  expect([keyOf(RUNNING_GAME_KEY, FIRST_GROUP), keyOf(LAST_TABLE_KEY, FIRST_GROUP)]).toEqual(['deck-atlas-running-game', 'deck-atlas-last-table'])
  expect(keyOf(LAST_TABLE_KEY, TUESDAY)).toBe('deck-atlas-0123456789abcdef-last-table')
  // In Node no group was chosen: the open one is the first group.
  expect(keyOf(LAST_TABLE_KEY)).toBe(LAST_TABLE_KEY)
})

it('opens the moved group’s database, as built before several groups, untouched as the first group', async () => {
  const old = new Dexie(FIRST_GROUP)
  old.version(3).stores({ players: 'id', decks: 'id', games: 'id', own: 'id', group: 'id' })
  const edits = {}
  await old.table('own').add({ id: 'own', key: 'key F', me: 'players/wren', answer: 'a' })
  await old.table('group').add({ id: 'group/this', name: 'Friday table', edits })
  await old.table('players').add({ id: 'players/wren', name: 'Wren', createdAt: 0, phones: { a: true }, deletedAt: null, mergedInto: null, edits })
  await old.table('decks').add({ id: 'decks/a', player: 'players/wren', commander: 'Ember', deletedAt: null, mergedInto: null, goneAt: null, edits })
  await old.table('games').add({ id: 'games/a', playedAt: 1, edits })
  old.close()

  // Nothing chosen yet, as on a phone updated from before.
  const first = new Database(FIRST_GROUP)
  expect(await settleOpenGroup(first, fakeStorage())).toBe(false)
  expect(await listGroups(first)).toEqual([{ database: FIRST_GROUP, key: 'key F', name: 'Friday table', alias: 'Wren', open: true }])
  expect([await first.decks.count(), await first.games.count()]).toEqual([1, 1])
})
