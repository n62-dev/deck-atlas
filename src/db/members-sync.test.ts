import { expect, it } from 'vitest'
import { fromBase64Url } from '../crypto/bytes'
import { bodyOf, nextList, rankOf, type MemberList } from '../crypto/list'
import { sent } from '../crypto/made-up-list'
import { newGroupSecret } from '../crypto/secret'
import { changesSigner, MAX_CHAIN } from './members-chain'
import { MembersDatabase } from './members-database'
import { firstList, takeList } from './members-store'
import { editIds, editsById, listsAbove, newestSecret, ownRank, putSecret, secretNumbered } from './members-sync'
import { aMembersGroup, NOW } from './members-test-group'

/** Ada is admin of list 1; she hands the role to Ben (list 2, signed by her); Ben signs lists 3 and 4. A phone with list 1 needs list 2 before 4. */
async function handover() {
  const s = await aMembersGroup()
  const { g, db, first } = s
  const second = (await takeList(db, sent(await g.signAsAdmin(nextList(bodyOf(first), { admin: { ...first.admin, phone: g.ben.id } }))), NOW))!
  const bens = (body: Parameters<typeof nextList>[0], changes = {}) => g.signAsAdmin(nextList(body, changes), g.keyA, g.ben.keys)
  const third = (await takeList(db, sent(await bens(bodyOf(second))), NOW))!
  const fourth = (await takeList(db, sent(await bens(bodyOf(third), { kept: ['x'] })), NOW))!
  return { ...s, second, third, fourth }
}

it('says which lists change who may sign: the term, the admin or the recovery key, not a phone being added or the data being kept', async () => {
  const { g, first, second, third } = await handover()
  expect(changesSigner(first, second)).toBe(true)
  expect(changesSigner(second, third)).toBe(false)
  expect(changesSigner(first, await g.signAsAdmin(nextList(bodyOf(first), { kept: ['a'] })))).toBe(false)
  expect(changesSigner(first, { ...first, term: 1 })).toBe(true)
  expect(changesSigner(first, { ...first, recovery: { ...first.recovery, keys: { ...first.recovery.keys, sign: 'x' } } })).toBe(true)
  expect(changesSigner(first, { ...first, recovery: { ...first.recovery, box: 'another box' } })).toBe(false)
})

it('keeps the first list and the handover lists, and sends a phone that is behind the lists it can take, in order, the newest last', async () => {
  const { db, first, second, third, fourth } = await handover()
  expect((await db.chain.toArray()).map(row => row.version).sort()).toEqual([1, 2])
  const lists = (rank: Parameters<typeof listsAbove>[1]) => listsAbove(db, rank).then(found => found.map(list => list.version))
  expect(await lists(await rankOf(bodyOf(first)))).toEqual([2, 4])
  expect(await lists(await rankOf(bodyOf(second)))).toEqual([4])
  expect(await lists(await rankOf(bodyOf(third)))).toEqual([4])
  expect(await lists(await rankOf(bodyOf(fourth)))).toEqual([])
  expect(await lists({ term: 0, version: 99, hash: 'x' })).toEqual([])
  expect(await lists(null)).toEqual([4])
  expect(await listsAbove(new MembersDatabase(crypto.randomUUID()), null)).toEqual([])
  expect(await ownRank(db)).toEqual(await rankOf(bodyOf(fourth)))

  // A phone with list 1 takes them in that order, and not the newest on its own.
  const behind = new MembersDatabase(crypto.randomUUID())
  await firstList(behind, sent(first), NOW)
  const found = await listsAbove(db, await ownRank(behind))
  expect(await takeList(behind, sent(found[1]), NOW)).toBeNull()
  for (const list of found) expect(await takeList(behind, sent(list), NOW)).not.toBeNull()
  expect((await behind.list.get('current'))!.list.version).toBe(4)
})

it('keeps at most 50 handover lists, the newest', async () => {
  const s = await aMembersGroup()
  const { g, db } = s
  let admin = g.ada
  let list: MemberList = s.first
  for (let round = 0; round < MAX_CHAIN + 3; round++) {
    const next = admin === g.ada ? g.ben : g.ada
    list = (await takeList(db, sent(await g.signAsAdmin(nextList(bodyOf(list), { admin: { ...list.admin, phone: next.id } }), g.keyA, admin.keys)), NOW))!
    admin = next
  }
  const rows = await db.chain.toArray()
  expect(rows).toHaveLength(MAX_CHAIN)
  expect(Math.min(...rows.map(row => row.version))).toBe(list.version - MAX_CHAIN + 1)
})

it('lists the ids of the stored edits and gives the edits by id, with their signatures, leaving out what it does not hold', async () => {
  const { g, db, makePlayer, makeDeck, take } = await aMembersGroup()
  const edits = [await makePlayer(g.ben, 'Ben'), await makeDeck(g.ben), await makePlayer(g.ada, 'Ada')]
  expect(await take(edits)).toBe(3)
  const ids = await editIds(db)
  expect(ids).toHaveLength(3)
  expect(await editsById(db, [])).toEqual([])
  const found = await editsById(db, [...ids, 'not-held'])
  expect(found).toHaveLength(3)
  expect(found.every(edit => typeof edit.signature === 'string' && !('id' in edit))).toBe(true)
  expect(found.map(edit => edit.record).sort()).toEqual(edits.map(edit => edit.record).sort())
  expect(await take(found)).toBe(3)
})

it('keeps each secret with the gift it came in, the first one of a number only, and finds the newest or one by number', async () => {
  const { db } = await aMembersGroup()
  expect(await newestSecret(db)).toBeNull()
  const [one, two] = [newGroupSecret(1), newGroupSecret(2)]
  await putSecret(db, one)
  await putSecret(db, two, { suite: 1, group: 'g', number: 2, list: 'l', boxes: {}, signature: '1.x' })
  await putSecret(db, { number: 2, bytes: newGroupSecret(2).bytes })
  expect((await newestSecret(db))!.secret).toEqual(two)
  expect((await newestSecret(db))!.gift).toMatchObject({ number: 2 })
  expect(await secretNumbered(db, 1)).toEqual(one)
  expect(await secretNumbered(db, 3)).toBeNull()
  // A row that is not a secret is not used.
  await db.secrets.put({ number: 9, secret: 'short' })
  expect((await newestSecret(db))!.secret.number).toBe(2)
  expect(await secretNumbered(db, 9)).toBeNull()
  expect(fromBase64Url((await db.secrets.get(1))!.secret)).toHaveLength(32)
})
