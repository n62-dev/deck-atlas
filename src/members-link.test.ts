import { expect, it } from 'vitest'
import { userIdOf } from './crypto/identity'
import { publicKeysOf } from './crypto/keys'
import { takeEdits, readRecords } from './db/members-store'
import { aWorld, at, NOW } from './members-test-world'

const userOf = async (phone: Awaited<ReturnType<typeof aWorld>>['phones']['ada']) => (await userIdOf(await publicKeysOf(phone.made.keys)))!

it('three phones that meet get the same records: each had edits the others lacked, and a deck move by the owner wins everywhere', async () => {
  const w = await aWorld(['cleo'])
  const { phones, makePlayer, makeDeck, change, deck } = w
  const edits = {
    ada: [await makePlayer('ada', 'Ada')],
    ben: [await makePlayer('ben', 'Ben'), await makeDeck('ben'), await change('ben', deck('ben'), at(5), { label: 'Eel' })],
    cleo: [await makePlayer('cleo', 'Cleo'), await makeDeck('cleo')],
  }
  for (const name of ['ada', 'ben', 'cleo'] as const) await takeEdits(phones[name].db, edits[name], NOW)
  for (const name of ['ada', 'ben', 'cleo'] as const) await w.connect(name)
  await w.settle()
  const [ada, ben, cleo] = [await w.records('ada'), await w.records('ben'), await w.records('cleo')]
  expect(Object.keys(ada)).toHaveLength(5)
  expect(ben).toEqual(ada)
  expect(cleo).toEqual(ada)
  expect(ada[deck('ben')]).toMatchObject({ label: 'Eel' })
  expect(phones.ada.seen.changed).toBeGreaterThan(0)
  // Each saw the other two come online, as phone ids and not as users.
  expect(phones.ada.seen.online.at(-1)!.sort()).toEqual([phones.ben.made.id, phones.cleo.made.id].sort())
})

it('passes on a new edit to the phones that hold the same list, and not back to the one it came from', async () => {
  const w = await aWorld(['cleo'])
  for (const name of ['ada', 'ben', 'cleo'] as const) await w.connect(name)
  await w.settle()
  const edit = await w.makePlayer('ben', 'Ben')
  await takeEdits(w.phones.ben.db, [edit], NOW)
  await w.phones.ben.link!.share([(await w.phones.ben.db.edits.toArray())[0].id])
  await w.settle()
  expect(Object.keys(await w.records('ada'))).toEqual([w.player('ben')])
  expect(Object.keys(await w.records('cleo'))).toEqual([w.player('ben')])
  // Ada took it in from Ben and gave it to Cleo, not back to Ben.
  expect(w.world.sent(await userOf(w.phones.ada), await userOf(w.phones.ben), 'edits')).toHaveLength(0)
})

it('takes a snapshot when the link starts and, after a week, when the data changes; not before', async () => {
  const w = await aWorld([])
  let now = NOW
  await w.connect('ada', { now: () => now })
  await w.settle()
  expect(await w.phones.ada.db.snapshots.count()).toBe(1)
  now += 6 * 24 * 3600 * 1000
  await takeEdits(w.phones.ada.db, [await w.makePlayer('ada', 'Ada')], now)
  await w.phones.ada.link!.share((await w.phones.ada.db.edits.toArray()).map(({ id }) => id))
  const ben = await w.connect('ben', { now: () => now })
  await w.settle()
  expect(await w.phones.ada.db.snapshots.count()).toBe(1)
  now += 2 * 24 * 3600 * 1000
  await takeEdits(w.phones.ben.db, [await w.makePlayer('ben', 'Ben')], now)
  await ben.share((await w.phones.ben.db.edits.toArray()).map(({ id }) => id))
  await w.settle()
  expect(await w.phones.ada.db.snapshots.count()).toBe(2)
})

it('works the records out again when the link starts: an app that was just updated may count an edit the one before left out', async () => {
  const w = await aWorld([])
  const { db } = w.phones.ben
  await takeEdits(db, [await w.makePlayer('ben', 'Ben')], NOW)
  // As the version before would have left them, with the edit stored.
  const row = (await readRecords(db)).find(({ id }) => id === w.player('ben'))!
  await db.records.put({ ...row, name: 'Before' } as typeof row)
  await w.connect('ben')
  expect((await w.records('ben'))[w.player('ben')]).toMatchObject({ name: 'Ben' })
})
