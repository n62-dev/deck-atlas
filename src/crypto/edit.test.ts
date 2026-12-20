import { afterEach, beforeAll, expect, it } from 'vitest'
import { list as madeUpList } from '../core/replay-phones'
import { replay } from '../core/replay'
import { newRecordId } from '../core/record-ids'
import { openEdit, signEdit, type EditCheck, type StoredEdit } from './edit'
import { makePhoneKeys, phoneId, publicKeysOf, type PhoneKeys } from './keys'
import { editId } from './sign'
import { SUITES } from './suite'

// Made-up phones: Ada's is the admin's, Ben's is a member, Cleo's was never added.
const GROUP = 'made-up-group'
let ada: PhoneKeys, ben: PhoneKeys, cleo: PhoneKeys, check: EditCheck, ids: Record<string, string>

afterEach(() => { delete SUITES[2] })
beforeAll(async () => {
  ;[ada, ben, cleo] = await Promise.all([makePhoneKeys(1), makePhoneKeys(1), makePhoneKeys(1)])
  const [adaKeys, benKeys, cleoKeys] = await Promise.all([ada, ben, cleo].map(publicKeysOf))
  ids = { ada: await phoneId(adaKeys), ben: await phoneId(benKeys), cleo: await phoneId(cleoKeys) }
  check = { group: GROUP, lowestSuite: 1, phones: [{ id: ids.ada, keys: adaKeys }, { id: ids.ben, keys: benKeys }], kept: new Set() }
})

const body = (record: string, fields: Record<string, unknown> = { name: 'Ada' }) => ({ group: GROUP, record, time: 1_800_000_000_000, fields })
const open = (raw: unknown, on = check) => openEdit(raw, on)
/** The same through JSON, as it arrives from another phone. */
const sent = (stored: StoredEdit): Record<string, unknown> => JSON.parse(JSON.stringify(stored))

it('opens a signed edit of a listed phone, with the id that names what was signed', async () => {
  const stored = await signEdit(ada, { ...body(`players/${ids.ada}.1`), create: true })
  expect(stored).toMatchObject({ suite: 1, signer: ids.ada, create: true })
  const opened = await open(sent(stored))
  expect(opened).toEqual({ id: await editId(1, { ...body(`players/${ids.ada}.1`), signer: ids.ada, create: true }), group: GROUP, record: `players/${ids.ada}.1`, signer: ids.ada, time: 1_800_000_000_000, create: true, fields: { name: 'Ada' } })
  // Another signature of the same edit has the same id, and bytes the sender added are not part of it.
  expect((await open({ ...sent(await signEdit(ada, { ...body(`players/${ids.ada}.1`), create: true })), extra: 1 }))!.id).toBe(opened!.id)
})

it('refuses a changed record, field, time, group or signer, and a signature of another phone', async () => {
  const stored = await signEdit(ben, body('decks/x.1', { label: 'Tide' }))
  expect(await open(sent(stored))).not.toBeNull()
  for (const changed of [{ record: 'decks/x.2' }, { fields: { label: 'Other' } }, { time: stored.time + 1 }, { group: 'another-group' }, { signer: ids.ada }, { create: true }, { suite: 2 }, { signature: undefined }, { signature: 5 }]) {
    expect(await open({ ...sent(stored), ...changed }), JSON.stringify(changed)).toBeNull()
  }
  expect(await open({ ...sent(stored), signature: (await signEdit(ada, body('decks/x.1', { label: 'Tide' }))).signature })).toBeNull()
})

it('refuses an edit of a phone that is not on the list, also one signed by itself', async () => {
  expect(await open(sent(await signEdit(cleo, body('decks/x.1', { label: 'Tide' }))))).toBeNull()
})

it('accepts an edit that the admin vouched for without a signature, or with a wrong one, from any phone', async () => {
  const stored = await signEdit(cleo, body('decks/x.1', { label: 'Tide' }))
  const id = await editId(1, { ...body('decks/x.1', { label: 'Tide' }), signer: ids.cleo })
  const vouching = { ...check, kept: new Set([id]) }
  expect((await open(sent(stored), vouching))!.id).toBe(id)
  expect((await open({ ...sent(stored), signature: undefined }, vouching))!.id).toBe(id)
  expect((await open({ ...sent(stored), signature: '1.AAAA' }, vouching))!.id).toBe(id)
  // Only for exactly that edit.
  expect(await open({ ...sent(stored), fields: { label: 'Other' }, signature: undefined }, vouching)).toBeNull()
})

it('refuses an unknown suite, a suite below the list\'s lowest and a suite the key doesn\'t have, without throwing', async () => {
  const stored = await signEdit(ben, body('decks/x.1', { label: 'Tide' }))
  for (const suite of [0, 2, 99, -1, 1.5, '1', null, undefined, NaN]) expect(await open({ ...sent(stored), suite }), String(suite)).toBeNull()
  expect(await open({ ...sent(stored), signature: `99.${stored.signature!.slice(2)}` })).toBeNull()
  expect(await open(sent(stored), { ...check, lowestSuite: 2 })).toBeNull()
  // A made-up suite 2 is known now: an edit of suite 1 is still refused if the list wants 2, and an edit "of suite 2" by a suite 1 key is.
  SUITES[2] = { id: 2, curve: 'P-384', hash: 'SHA-384', order: 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFC7634D81F4372DDF581A0DB248B0A77AECEC196ACCC52973n }
  expect(await open(sent(stored), { ...check, lowestSuite: 2 })).toBeNull()
  expect(await open({ ...sent(stored), suite: 2 })).toBeNull()
  const two = await makePhoneKeys(2)
  const withTwo = { ...check, lowestSuite: 2, phones: [{ id: ids.ada, keys: await publicKeysOf(two) }] }
  expect(await open({ ...sent(await signEdit(two, body('decks/x.1', { label: 'Tide' }))), signer: ids.ada }, withTwo)).toBeNull() // signed over another signer
  const own = await signEdit(two, body('decks/x.1', { label: 'Tide' }))
  expect(await open(sent(own), { ...withTwo, phones: [{ id: own.signer, keys: await publicKeysOf(two) }] })).not.toBeNull()
})

it('refuses what is not an edit, whatever a sender makes up', async () => {
  const stored = sent(await signEdit(ben, body('decks/x.1', { label: 'Tide' })))
  for (const raw of [null, undefined, 5, 'edit', [], {}, { ...stored, fields: [] }, { ...stored, fields: null }, { ...stored, time: -1 }, { ...stored, time: 1.5 }, { ...stored, time: '1' },
    { ...stored, record: '' }, { ...stored, record: 'x'.repeat(101) }, { ...stored, signer: 7 }, { ...stored, group: undefined }, { ...stored, create: false }, { ...stored, create: 'true' }]) {
    expect(await open(raw), JSON.stringify(raw)).toBeNull()
  }
})

it('goes from signing through opening to the replay: a member\'s work counts, an unlisted phone\'s and a changed edit don\'t', async () => {
  const [adaPlayer, benPlayer] = [`players/${ids.ada}.1`, `players/${ids.ben}.1`]
  const [deck, game] = [newRecordId('decks', ids.ben), newRecordId('games', ids.ben)]
  const made = await signEdit(ben, { ...body(deck, { player: benPlayer, commander: 'Made-up Commander' }), create: true })
  const things = [
    await signEdit(ada, { ...body(adaPlayer, { name: 'Ada' }), create: true }), await signEdit(ben, { ...body(benPlayer, { name: 'Ben' }), create: true }), made,
    await signEdit(cleo, { ...body(game, { result: {}, playedAt: 1 }), create: true }),
    await signEdit(ada, { ...body(deck, { label: 'Ada\'s' }), time: 1_800_000_000_003 }), // later than Ben's, but Ben's deck: only Ben changes it
    await signEdit(ben, { ...body(deck, { label: 'Ben\'s' }), time: 1_800_000_000_002 }),
    { ...made, fields: { player: benPlayer, commander: 'Other' } },
  ]
  const opened = (await Promise.all(things.map(raw => open(sent(raw))))).filter(Boolean)
  expect(opened).toHaveLength(5) // the unlisted phone's and the changed edit are gone
  const { records } = replay(opened as never[], madeUpList(1, [[ids.ada, adaPlayer, 0], [ids.ben, benPlayer, 0]]), 1_800_000_000_000 + 1000)
  expect(Object.keys(records).sort()).toEqual([adaPlayer, benPlayer, deck].sort())
  expect(records[deck]).toMatchObject({ label: 'Ben\'s', commander: 'Made-up Commander' })
})
