import { beforeAll, expect, it } from 'vitest'
import { replay, type Edit } from '../core/replay'
import { checkEdit, openEdit, signEdit, type CheckedEdit, type StoredEdit } from './edit'
import { addPhone, bodyOf, nextList, removePhones, type MemberList } from './list'
import { editCheckOf, replayListOf } from './list-views'
import { acceptList } from './list-accept'
import { DAY, GROUP, makeUpGroup, sent, type MadeUpPhone } from './made-up-list'
import type { PhoneKeys } from './keys'

// Made-up group: Ada is the admin, Ben and Cleo are members. Ben leaves; his player, deck and game stay, and he is a guest again.
let g: Awaited<ReturnType<typeof makeUpGroup>>
let before: MemberList, after: MemberList, all: CheckedEdit[], now: number
const at = (seconds: number) => DAY + 10_000 + seconds * 1000
const RESULT = { type: 'free-for-all', seats: [0, 1].map(side => ({ player: 'players/a', deck: 'decks/a', side })), winners: [0], firstSeat: null, direction: null }
const [PLAYER, DECK, GAME] = ['players', 'decks', 'games'] as const

const make = async (phone: MadeUpPhone, keys: PhoneKeys, kind: typeof PLAYER | typeof DECK | typeof GAME, time: number, fields: Record<string, unknown>) => {
  const stored = await signEdit(keys, { group: GROUP, record: `${kind}/${phone.id}.1`, time, fields, create: true })
  return stored
}
const change = (phone: MadeUpPhone, keys: PhoneKeys, record: string, time: number, fields: Record<string, unknown>) => signEdit(keys, { group: GROUP, record, time, fields })
const opened = async (stored: StoredEdit, list: MemberList) => (await openEdit(sent(stored), editCheckOf(list)))!
const asEdit = ({ id, group, record, signer, time, create, fields }: CheckedEdit): Edit => ({ id, group, record, signer, time, ...(create && { create }), fields })
const records = (edits: CheckedEdit[], list: MemberList) => replay(edits.map(asEdit), replayListOf(list), now)

beforeAll(async () => {
  g = await makeUpGroup()
  now = at(1000)
  const body = addPhone(g.body, g.cleo.entry)
  before = await g.signAsAdmin(body)
  const stored = [
    await make(g.ben, g.ben.keys, PLAYER, at(1), { name: 'Ben' }),
    await make(g.ben, g.ben.keys, DECK, at(2), { player: `players/${g.ben.id}.1`, commander: 'Made-up Commander', label: 'Tide' }),
    await make(g.ben, g.ben.keys, GAME, at(3), { result: RESULT, playedAt: at(3), note: 'Ben won' }),
    await make(g.ada, g.ada.keys, PLAYER, at(4), { name: 'Ada' }),
  ]
  all = [...await Promise.all(stored.map(edit => opened(edit, before)))]
  const removal = removePhones(bodyOf(before), [g.ben.id], records(all, before).winners)
  after = (await acceptList(before, sent(await g.signAsAdmin(removal))))!
})

it('takes the removal, which keeps what counted as `kept` and writes Ben off for good', () => {
  expect(after.version).toBe(before.version + 1)
  expect(after.phones.map(({ id }) => id)).not.toContain(g.ben.id)
  expect(after.removed.map(({ id }) => id)).toEqual([g.ben.id])
  expect(after.kept.sort()).toEqual(all.map(({ id }) => id).sort())
})

it('keeps the removed friend’s player, deck and game exactly as they were', () => {
  const [then, now_] = [records(all, before).records, records(all, after).records]
  expect(Object.keys(now_)).toContain(`games/${g.ben.id}.1`)
  expect(now_).toEqual(then)
})

it('F1: opens the removed phone’s kept edits without a signature, and believes nothing it signs later, however well signed; the admin keeping such an edit is the only way in', async () => {
  const check = editCheckOf(after)
  // Its keys stay in the list (line identity, never listed again), but are no signer of edits.
  expect(after.removed.map(({ id }) => id)).toEqual([g.ben.id])
  expect(check.phones.map(({ id }) => id)).not.toContain(g.ben.id)
  for (const edit of all) expect(await openEdit(sent({ ...edit, suite: 1 }), check), 'kept needs no signature').not.toBeNull()
  const lastNight = await change(g.ben, g.ben.keys, `decks/${g.ben.id}.1`, at(500), { label: 'Last night' })
  expect(await openEdit(sent(lastNight), editCheckOf(before))).not.toBeNull()
  expect(await openEdit(sent(lastNight), check)).toBeNull()
  expect((await checkEdit(sent(lastNight), check)).forged).toBe(false)
  // The admin vouching for it is the one way in (it is then an edit like any kept one: nothing is checked, so the admin looks at what it keeps).
  const vouched = await acceptList(after, sent(await g.signAsAdmin(nextList(bodyOf(after), { kept: [...after.kept, (await opened(lastNight, before)).id] }))))
  expect(await openEdit(sent(lastNight), editCheckOf(vouched!))).not.toBeNull()
})

it('keeps a removed phone removed with the keys it had: a list that forgets it or changes its keys is refused', async () => {
  const [other] = [g.cleo.entry.keys]
  const swapped = nextList(bodyOf(after), { removed: after.removed.map(gone => ({ ...gone, keys: other })) })
  expect(await acceptList(after, sent(await g.signAsAdmin(swapped)))).toBeNull()
  expect(await acceptList(after, sent(await g.signAsAdmin(nextList(bodyOf(after), { removed: [] }))))).toBeNull()
})

it('makes the removed friend a guest again: any member changes the deck, the games stay', async () => {
  const deck = `decks/${g.ben.id}.1`
  const byCleo = await opened(await change(g.cleo, g.cleo.keys, deck, at(600), { label: 'Cleo’s change' }), after)
  // With Ben on the list, only Ben may change his deck.
  expect(records([...all, byCleo], before).records[deck].label).toBe('Tide')
  const result = records([...all, byCleo], after).records
  expect(result[deck].label).toBe('Cleo’s change')
  const deleted = await opened(await change(g.ada, g.ada.keys, deck, at(601), { deletedAt: at(601) }), after)
  expect(records([...all, byCleo, deleted], after).records[deck].deletedAt).toBe(at(601))
  // Their games are still there, and nobody can rewrite them.
  const game = `games/${g.ben.id}.1`
  const rewrite = await opened(await change(g.ada, g.ada.keys, game, at(602), { result: { ...RESULT, winners: [1] } }), after)
  expect(records([...all, rewrite], after).records[game].result).toEqual(RESULT)
})

it('lets only the admin phone delete the removed friend’s deck for good, and not a member’s deck (Norman, 2026-12-20)', async () => {
  const deck = `decks/${g.ben.id}.1`
  expect(replayListOf(after).admin).toBe(g.ada.id)
  const byCleo = await opened(await change(g.cleo, g.cleo.keys, deck, at(610), { goneAt: at(610) }), after)
  expect(records([...all, byCleo], after).records[deck].goneAt).toBeNull()
  const byAda = await opened(await change(g.ada, g.ada.keys, deck, at(611), { goneAt: at(611) }), after)
  expect(records([...all, byAda], after).records[deck].goneAt).toBe(at(611))
  // With Ben on the list the deck is his: not even the admin may delete it for good.
  expect(records([...all, byAda], before).records[deck].goneAt).toBeNull()
})

it('does not count edits that Ben signs after his removal, if they were slipped into the replay', async () => {
  const deck = `decks/${g.ben.id}.1`
  const late = await opened(await change(g.ben, g.ben.keys, deck, at(700), { label: 'After the removal' }), before)
  expect(records([...all, late], after).records[deck].label).toBe('Tide')
})

it('leaves out an edit of a listed phone that the admin dropped, and keeps a removed id off the list', async () => {
  const deck = `decks/${g.ben.id}.1`
  const bad = await opened(await change(g.cleo, g.cleo.keys, deck, at(800), { label: 'Bad data' }), after)
  expect(records([...all, bad], after).records[deck].label).toBe('Bad data')
  const dropped = (await acceptList(after, sent(await g.signAsAdmin(nextList(bodyOf(after), { dropped: [bad.id] })))))!
  expect(records([...all, bad], dropped).records[deck].label).toBe('Tide')
  // His id can't be listed again, and his old keys can't be added.
  expect(() => addPhone(bodyOf(dropped), g.ben.entry)).toThrow('removed')
  expect(await acceptList(dropped, sent(await g.signAsAdmin(nextList(bodyOf(dropped), { phones: [...dropped.phones, g.ben.entry].sort((a, b) => (a.id < b.id ? -1 : 1)) }))))).toBeNull()
})
