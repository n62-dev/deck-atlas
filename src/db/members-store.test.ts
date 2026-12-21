import { Dexie } from 'dexie'
import { expect, it } from 'vitest'
import { signEdit } from '../crypto/edit'
import { bodyOf, nextList } from '../crypto/list'
import { GROUP, sent } from '../crypto/made-up-list'
import { isGroupDatabase } from './database'
import { MembersDatabase, membersDatabaseName } from './members-database'
import { firstList, readRecords, refresh, replayEdits, storedEdits, takeEdits, takeList } from './members-store'
import { aMembersGroup, at, NOW } from './members-test-group'

it('uses a database of its own, which an old group database never matches, and leaves the old one alone', async () => {
  expect(membersDatabaseName('abc_DEF-1')).toBe('deck-atlas-members-abc_DEF-1')
  expect(isGroupDatabase(membersDatabaseName('0123456789abcdef'))).toBe(true)
  for (const old of ['deck-atlas', 'deck-atlas-0123456789abcdef', 'deck-atlas-members', 'deck-atlas-keys']) expect(isGroupDatabase(old), old).toBe(false)
  const old = new Dexie('deck-atlas-old-one')
  old.version(1).stores({ players: 'id' })
  await old.table('players').add({ id: 'players/x', name: 'Old' })
  const fresh = new MembersDatabase(membersDatabaseName('some-group'))
  expect(await fresh.edits.count()).toBe(0)
  expect(await old.table('players').count()).toBe(1)
  expect(fresh.tables.map(table => table.name).sort()).toEqual(['chain', 'doors', 'edits', 'list', 'records', 'secrets', 'snapshots'])
})

it('stores the first list and nothing else takes its place there, and an empty group has no records', async () => {
  const { g, db, first } = await aMembersGroup()
  expect(first.version).toBe(1)
  expect(await readRecords(db)).toEqual([])
  const other = new MembersDatabase(crypto.randomUUID())
  expect(await firstList(other, { ...sent(first) as object, version: 2 }, NOW)).toBeNull()
  expect(await firstList(other, null, NOW)).toBeNull()
  expect(await other.list.count()).toBe(0)
  // A second first list on the same database is refused: only takeList replaces it.
  expect(await firstList(db, sent(await g.signAsAdmin(nextList(bodyOf(first), {}))), NOW)).toBeNull()
  expect((await db.list.get('current'))!.list.version).toBe(1)
})

it('takes signed edits of listed phones, keeps each with its signature, and works the records out', async () => {
  const { g, db, makePlayer, makeDeck, change, take, player, deck } = await aMembersGroup()
  const edits = [await makePlayer(g.ben, 'Ben'), await makeDeck(g.ben), await change(g.ben, deck(g.ben), at(3), { label: 'Eel' }), await makePlayer(g.ada, 'Ada')]
  expect(await take(edits)).toBe(4)
  expect(await take(edits)).toBe(4)
  expect(await db.edits.count()).toBe(4)
  expect(await db.edits.where('record').equals(deck(g.ben)).count()).toBe(2)
  expect((await storedEdits(db)).every(edit => typeof edit.signature === 'string')).toBe(true)
  const records = await readRecords(db)
  expect(records.map(({ kind }) => kind).sort()).toEqual(['decks', 'players', 'players'])
  expect(records.find(({ id }) => id === deck(g.ben))).toMatchObject({ kind: 'decks', label: 'Eel', player: player(g.ben), goneAt: null })
  expect(await readRecords(db, 'players')).toHaveLength(2)
})

it('refuses what is not signed by a listed phone, with the wrong group, record, fields or signature, and what is malformed, without a throw', async () => {
  const { g, db, makePlayer, makeDeck, change, take, deck } = await aMembersGroup()
  const good = await makePlayer(g.ben, 'Ben')
  const stranger = await makePlayer(g.cleo, 'Cleo')
  const forged = { ...good, fields: { name: 'Ben, forged' } }
  const otherGroup = sent(await signEdit(g.ben.keys, { group: 'another-group', record: `players/${g.ben.id}.2`, time: at(1), fields: { name: 'x' }, create: true }))
  const notAnEdit = sent(await signEdit(g.ben.keys, { group: GROUP, record: `players/${g.ben.id}.3`, time: at(1), fields: { colour: 'red' }, create: true }))
  const noFields = sent(await signEdit(g.ben.keys, { group: GROUP, record: `decks/${g.ben.id}.3`, time: at(1), fields: { player: 'players/x' }, create: true }))
  const junk = [null, 1, 'x', [], {}, { ...good, suite: 99 }, { ...good, signature: 5 }, { ...good, time: -1 }, { ...good, fields: [] }, { ...good, create: false }, { ...good, signature: undefined }]
  expect(await take([stranger, forged, otherGroup, notAnEdit, noFields, ...junk])).toBe(0)
  expect(await db.edits.count()).toBe(0)
  expect(await take([good, await makeDeck(g.ben), await change(g.ben, deck(g.ben), at(4), { bracket: 7 })])).toBe(2)
  expect(await takeEdits(db, 'not an array' as never, NOW)).toBe(0)
})

it('does nothing without a list, and refuses lists that are forged, old, or not signed by the stored list\'s admin', async () => {
  const { g, db, first, takeNext } = await aMembersGroup()
  const empty = new MembersDatabase(crypto.randomUUID())
  expect(await takeEdits(empty, [await signEdit(g.ben.keys, { group: GROUP, record: `players/${g.ben.id}.1`, time: at(1), fields: { name: 'x' }, create: true })], NOW)).toBe(0)
  expect(await takeList(empty, sent(first), NOW)).toBeNull()
  expect(await refresh(empty, NOW)).toBe(false)

  const next = nextList(bodyOf(first), {})
  expect(await takeList(db, sent(await g.signAsAdmin(next, g.stranger)), NOW)).toBeNull()
  expect(await takeList(db, sent(await g.signAsAdmin(next, g.keyA, g.ben.keys)), NOW)).toBeNull()
  expect(await takeList(db, { ...sent(await g.signAsAdmin(next)) as object, version: 9 }, NOW)).toBeNull()
  expect(await takeList(db, [null, 1, 'x', {}], NOW)).toBeNull()
  expect(await takeList(db, sent(first), NOW)).toBeNull()
  expect((await db.list.get('current'))!.list.version).toBe(1)
  expect((await takeNext({}))!.version).toBe(2)
})

it('reads storage like a sender: junk rows and a damaged list are skipped or give nothing, and no throw', async () => {
  const { g, db, makePlayer, take } = await aMembersGroup()
  await take([await makePlayer(g.ben, 'Ben')])
  await db.edits.bulkPut([
    { id: 'x1' }, { id: 'x2', group: 1 }, { id: 'x3', group: GROUP, record: 'players/q', signer: 's', time: 'soon', fields: {} },
    { id: 'x4', group: GROUP, record: 'players/q', signer: 's', time: 1, fields: [] },
  ] as never)
  expect(await replayEdits(db)).toHaveLength(1)
  expect(await storedEdits(db)).toHaveLength(1)
  expect(await refresh(db, NOW)).toBe(true)
  expect(await readRecords(db)).toHaveLength(1)
  await db.list.put({ id: 'current', hash: 'x', list: { version: 1 } } as never)
  expect(await takeEdits(db, [await makePlayer(g.ada, 'Ada')], NOW)).toBe(0)
  expect(await refresh(db, NOW)).toBe(false)
  expect(await takeList(db, null, NOW)).toBeNull()
})

it('keeps an edit dated ahead but does not count it until its time has come', async () => {
  const { g, db, makePlayer, makeDeck, change, take, deck } = await aMembersGroup()
  const ahead = await change(g.ben, deck(g.ben), NOW + 2 * 24 * 3600 * 1000, { label: 'Later' })
  await take([await makePlayer(g.ben, 'Ben'), await makeDeck(g.ben), ahead])
  expect((await readRecords(db, 'decks'))[0].label).toBe('Tide')
  expect(await db.edits.count()).toBe(3)
  await refresh(db, NOW + 2 * 24 * 3600 * 1000)
  expect((await readRecords(db, 'decks'))[0].label).toBe('Later')
})
