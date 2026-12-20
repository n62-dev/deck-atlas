import { expect, it } from 'vitest'
import { userIdOf } from './crypto/identity'
import { publicKeysOf } from './crypto/keys'
import { takeEdits } from './db/members-store'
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
