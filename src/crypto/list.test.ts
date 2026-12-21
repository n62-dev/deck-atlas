import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { toBase64Url } from './bytes'
import { acceptList, signList, signListWithRecovery } from './list-accept'
import { addPhone, bodyOf, compareRank, MAX_REMOVED, listChallenge, listHash, nextList, rankOf, readList, recoveredList, removePhones, sameName, wireKeys, type MemberList } from './list'
import { DAY, GROUP, makeUpGroup, makeUpPhone, listKey, ORIGIN, RP_ID, sent } from './made-up-list'
import { makeUpPasskey } from './made-up-passkey'
import { makeRecoveryKeys, newRecoveryCode, openRecoveryKeys } from './recovery'
import { SUITES } from './suite'

let g: Awaited<ReturnType<typeof makeUpGroup>>
let first: MemberList

beforeAll(async () => {
  g = await makeUpGroup()
  first = await g.signAsAdmin(g.body)
})
afterEach(() => { delete SUITES[2] })

const take = (current: MemberList | null, raw: unknown) => acceptList(current, sent(raw))
/** The next version, signed by the admin as the app would. */
const admin = (list: MemberList, changes: Parameters<typeof nextList>[1] = {}) => g.signAsAdmin(nextList(bodyOf(list), changes))

describe('signing and checking', () => {
  it('takes the first list on its own admin, then each next one on the admin of the one before', async () => {
    expect(await take(null, first)).toEqual(first)
    const second = await admin(first, { kept: ['edit-1'] })
    expect(await take(first, second)).toEqual(second)
    expect(await take(second, await admin(second))).not.toBeNull()
  })

  it('takes a list signed with either hardware key, and refuses a key that is not on the list', async () => {
    expect(await take(first, await g.signAsAdmin(nextList(g.body, {}), g.keyA))).not.toBeNull()
    expect(await take(first, await g.signAsAdmin(nextList(g.body, {}), g.keyB))).not.toBeNull()
    expect(await take(first, await g.signAsAdmin(nextList(g.body, {}), g.stranger))).toBeNull()
    // The same key under another origin or host name is another passkey.
    const elsewhere = await makeUpPasskey('https://other.example', RP_ID)
    expect(await take(first, await g.signAsAdmin(nextList(g.body, {}), elsewhere))).toBeNull()
  })

  it('refuses a list that lacks the phone signature or the passkey, or has them from the wrong place', async () => {
    const next = await admin(first)
    expect(await take(first, next)).not.toBeNull()
    expect(await take(first, { ...next, signatures: { passkey: next.signatures.passkey } })).toBeNull()
    expect(await take(first, { ...next, signatures: { phone: next.signatures.phone } })).toBeNull()
    expect(await take(first, { ...next, signatures: {} })).toBeNull()
    expect(await take(first, { ...next, signatures: { recovery: next.signatures.phone } })).toBeNull()
    // Ben's phone key with the admin's passkey, and the admin's phone key with a passkey that signed something else.
    const bens = await signList({ ...nextList(g.body, {}), admin: { ...g.body.admin, phone: g.ben.id } }, g.ben.keys, g.keyA.assert)
    expect(await take(first, bens)).toBeNull()
    const other = await admin(first, { kept: ['x'] })
    expect(await take(first, { ...next, signatures: { ...next.signatures, passkey: other.signatures.passkey } })).toBeNull()
    expect(await take(first, { ...next, signatures: { ...next.signatures, phone: other.signatures.phone } })).toBeNull()
  })

  it('refuses a passkey assertion made without the phone’s lock', async () => {
    const unlocked = await makeUpPasskey(ORIGIN, RP_ID, { verified: false })
    const body = nextList(g.body, { admin: { ...g.body.admin, passkeys: [listKey(unlocked)] } })
    expect(await take(null, await g.signAsAdmin(body, unlocked))).toBeNull()
    const [locked] = [await makeUpPasskey(ORIGIN, RP_ID)]
    expect(await take(null, await g.signAsAdmin({ ...body, admin: { ...body.admin, passkeys: [listKey(locked)] } }, locked))).not.toBeNull()
  })

  it('refuses any changed part of a signed list', async () => {
    const next = await admin(first)
    const stranger = await makeUpPhone('Stranger', DAY)
    const changes: Record<string, unknown>[] = [
      { version: next.version + 1 }, { kept: ['made-up'] }, { dropped: ['made-up'] }, { lowestSuite: 1.5 },
      { phones: [...next.phones, stranger.entry].sort((a, b) => (a.id < b.id ? -1 : 1)) }, { phones: next.phones.map(phone => ({ ...phone, player: 'players/x.1' })) },
      { phones: next.phones.map(phone => ({ ...phone, added: 0 })) }, { admin: { ...next.admin, rpId: 'other.example' } },
      { recovery: { ...next.recovery, box: first.recovery.box.slice(1) } }, { removed: [{ id: 'made-up', name: 'Gone', at: 5, keys: g.ben.entry.keys }] }, { group: 'another-group' }, { term: 1 },
    ]
    for (const change of changes) expect(await take(first, { ...next, ...change }), JSON.stringify(change).slice(0, 60)).toBeNull()
  })

  it('refuses a list from another group, and one that is not a list', async () => {
    const other = await makeUpGroup()
    const signed = await other.signAsAdmin(nextList({ ...other.body, group: 'another-group' }, {}))
    expect(await take(first, signed)).toBeNull()
    for (const junk of [null, 5, 'list', [], {}, { ...first, phones: 'many' }, { ...first, suite: 7 }, { ...first, version: 0 }, { ...first, version: 1.5 }, { ...first, signatures: [] }]) {
      expect(await take(null, junk)).toBeNull()
    }
  })

  it('refuses a list that is out of order, has a phone whose id is not its keys, or an admin who is not listed', async () => {
    const next = await admin(first, { kept: ['a', 'b'] })
    for (const change of [
      { kept: ['b', 'a'] }, { kept: ['a', 'a'] }, { kept: ['a b'] }, { phones: [...next.phones].reverse() },
      { phones: [{ ...next.phones[0], id: next.phones[1].id }, ...next.phones.slice(1)] },
      { admin: { ...next.admin, phone: 'someone' } },
      { admin: { ...next.admin, passkeys: [next.admin.passkeys[0], next.admin.passkeys[0]] } }, { admin: { ...next.admin, passkeys: [...next.admin.passkeys, { key: 'AA', name: 'x' }] } },
    ]) expect(await readList(sent({ ...next, ...change })), JSON.stringify(change).slice(0, 60)).toBeNull()
    expect(await readList(sent(next))).toEqual(next)
  })

  it('reads only the known fields: an extra field changes nothing, not even the hash', async () => {
    const read = (await readList({ ...(sent(first) as object), extra: 1, admin: { ...first.admin, more: 2 } }))!
    expect(read).toEqual(first)
    expect(await listHash(bodyOf(read))).toBe(await listHash(bodyOf(first)))
  })

  it('has the list’s hash as the passkey’s challenge, with the suite and our tag in it', async () => {
    const challenge = await listChallenge(g.body)
    expect(toBase64Url(challenge)).toBe(await listHash(g.body))
    expect(await listHash({ ...g.body, version: 2 })).not.toBe(await listHash(g.body))
  })
})

describe('the admin’s hardware keys', () => {
  it('adds, replaces and removes a key as an admin action: the phone and a key already on the list', async () => {
    const third = await makeUpPasskey(ORIGIN, RP_ID)
    const key = (passkey: { spki: Uint8Array<ArrayBuffer> }) => listKey(passkey)
    // Removing key B: signed with A (or B), then B no longer counts.
    const onlyA = await g.signAsAdmin(nextList(g.body, { admin: { ...g.body.admin, passkeys: [key(g.keyA)] } }), g.keyB)
    expect(await take(first, onlyA)).not.toBeNull()
    expect(await take(onlyA, await admin(onlyA))).not.toBeNull()
    expect(await take(onlyA, await g.signAsAdmin(nextList(bodyOf(onlyA), {}), g.keyB))).toBeNull()
    // Replacing A with a third key needs A; the third key can't add itself, and a stranger's key can't.
    const replaced = nextList(bodyOf(onlyA), { admin: { ...onlyA.admin, passkeys: [key(third)] } })
    expect(await take(onlyA, await g.signAsAdmin(replaced, third))).toBeNull()
    expect(await take(onlyA, await g.signAsAdmin(replaced, g.stranger))).toBeNull()
    const swapped = await g.signAsAdmin(replaced, g.keyA)
    expect(await take(onlyA, swapped)).not.toBeNull()
    // From then on, the third key signs and the first doesn't.
    expect(await take(swapped, await g.signAsAdmin(nextList(bodyOf(swapped), {}), third))).not.toBeNull()
    expect(await take(swapped, await g.signAsAdmin(nextList(bodyOf(swapped), {}), g.keyA))).toBeNull()
  })

  it('names each key in the signed body, as plain text of at most 24 characters, and a changed name is a changed list', async () => {
    const next = await admin(first)
    expect(next.admin.passkeys.map(({ name }) => name)).toEqual(['YubiKey A', 'YubiKey B'])
    const named = (name: unknown) => sent({ ...next, admin: { ...next.admin, passkeys: [{ ...next.admin.passkeys[0], name }, next.admin.passkeys[1]] } })
    for (const bad of ['', ' padded ', 'x'.repeat(25), 'two\nlines', 'zero\u200Bwidth', 7, undefined]) expect(await readList(named(bad)), String(bad)).toBeNull()
    expect(await readList(named('Passkey on this device'))).not.toBeNull()
    // Unique in the list, compared trimmed and without regard to case.
    for (const same of ['YubiKey B', 'yubikey b', 'YUBIKEY B']) expect(await readList(named(same)), same).toBeNull()
    expect(sameName(' Yubikey b ', 'YubiKey B')).toBe(true)
    expect(await take(first, named('Renamed'))).toBeNull()
  })

  it('keeps a security key’s credential id in the signed body: a list without ids is unchanged, a changed or malformed id is refused', async () => {
    const next = await admin(first)
    expect(next.admin.passkeys.every(key => key.id === undefined)).toBe(true)
    const withId = (id: unknown) => sent({ ...next, admin: { ...next.admin, passkeys: [{ ...next.admin.passkeys[0], id }, next.admin.passkeys[1]] } })
    const read = (await readList(withId('AQID')))!
    expect(read.admin.passkeys[0].id).toBe('AQID')
    expect(await readList(withId('not base64url!'))).toBeNull()
    expect(await readList(withId(7))).toBeNull()
    expect(await readList(withId('A'.repeat(1401)))).toBeNull()
    // The id is covered by the signature.
    expect(await take(first, withId('AQID'))).toBeNull()
    const signed = await g.signAsAdmin({ ...nextList(first, {}), admin: { ...first.admin, passkeys: [{ ...first.admin.passkeys[0], id: 'AQID' }, first.admin.passkeys[1]] } })
    expect(await take(first, signed)).not.toBeNull()
    expect(await take(first, sent({ ...signed, admin: { ...signed.admin, passkeys: [{ ...signed.admin.passkeys[0], id: 'BAUG' }, signed.admin.passkeys[1]] } }))).toBeNull()
  })

  it('names each removed device (id, name, time), in order of id, and refuses a removed entry that is malformed or out of order', async () => {
    const next = await admin(first, { phones: first.phones.filter(({ id }) => id !== g.ben.id), removed: [{ id: g.ben.id, name: 'Ben’s phone', at: 5, keys: g.ben.entry.keys }] })
    expect((await readList(sent(next)))!.removed).toEqual([{ id: g.ben.id, name: 'Ben’s phone', at: 5, keys: g.ben.entry.keys }])
    const withRemoved = (removed: unknown) => sent({ ...next, removed })
    const made = [g.ben, g.cleo].map(({ id, entry }) => ({ id, name: entry.name, at: 1, keys: entry.keys })).sort((x, y) => (x.id < y.id ? -1 : 1))
    const [a, b] = made
    expect(await readList(withRemoved([a, b]))).not.toBeNull()
    // The keys have to be the ones the id is the hash of (the id is then a hash of what the list holds), and in a form a listed phone's keys have.
    for (const bad of [[b, a], [a, a], [{ ...a, name: '' }], [{ ...a, name: ' padded ' }], [{ ...a, name: 'x'.repeat(41) }], [{ ...a, at: -1 }], [{ ...a, at: 1.5 }], [{ id: a.id }], ['aaa'], [{ ...a, id: 'not an id' }],
      [{ ...a, keys: b.keys }], [{ ...a, keys: undefined }], [{ ...a, keys: { ...a.keys, sign: 'AQID' } }], [{ ...a, keys: { ...a.keys, suite: 99 } }], [{ ...a, keys: { ...a.keys, extra: 'x', sign: 5 } }]]) {
      expect(await readList(withRemoved(bad)), JSON.stringify(bad)).toBeNull()
    }
    // Not more than `MAX_REMOVED`: every read checks each entry's keys against its id.
    expect(await readList(withRemoved(Array.from({ length: MAX_REMOVED + 1 }, () => a)))).toBeNull()
    // The name is signed: a changed one is a changed list.
    expect(await take(first, sent({ ...next, removed: [{ id: g.ben.id, name: 'Other', at: 5, keys: g.ben.entry.keys }] }))).toBeNull()
  })

  it('refuses three keys', async () => {
    const [x, y] = [await makeUpPasskey(ORIGIN, RP_ID), await makeUpPasskey(ORIGIN, RP_ID)]
    const keys = [g.keyA, g.keyB, x].map(passkey => listKey(passkey))
    expect(await take(first, await admin(first, { admin: { ...first.admin, passkeys: keys } }))).toBeNull()
    expect(await take(first, await admin(first, { admin: { ...first.admin, passkeys: [listKey(y)] } }))).not.toBeNull()
  })
})

describe('ranking and rollback', () => {
  it('never goes back: an older, the same, or an equal-version list is refused', async () => {
    const second = await admin(first, { kept: ['a'] })
    const third = await admin(second, { kept: ['b'] })
    expect(await take(third, second)).toBeNull()
    expect(await take(third, first)).toBeNull()
    expect(await take(third, third)).toBeNull()
    expect(await take(second, third)).not.toBeNull()
    // The admin's phone was restored from a backup and signed version 3 again, with other contents: whichever ranks lower is refused.
    const twin = await admin(second, { kept: ['c'] })
    const [low, high] = compareRank(await rankOf(bodyOf(third)), await rankOf(bodyOf(twin))) < 0 ? [third, twin] : [twin, third]
    expect(await take(high, low)).toBeNull()
    expect(await take(low, high)).not.toBeNull()
  })

  it('orders by term, then version, then hash, and is the same whichever way round it is asked', async () => {
    const rank = (term: number, version: number, hash: string) => ({ term, version, hash })
    const ranks = [rank(0, 5, 'b'), rank(0, 5, 'a'), rank(0, 6, 'a'), rank(1, 1, 'a'), rank(1, 1, 'c'), rank(0, 5, 'b')]
    for (const a of ranks) for (const b of ranks) expect([compareRank(a, b) > 0, compareRank(a, b) < 0]).toEqual([compareRank(b, a) < 0, compareRank(b, a) > 0])
    const sorted = [...ranks].sort(compareRank)
    expect(sorted.map(({ term, version, hash }) => `${term}${version}${hash}`)).toEqual(['05a', '05b', '05b', '06a', '11a', '11c'])
    expect(compareRank(ranks[0], ranks[5])).toBe(0)
  })

  it('has every phone end with the same list, whatever order the lists of the same version arrive in (H7)', async () => {
    const twins = await Promise.all(['a', 'b', 'c', 'd'].map(kept => admin(first, { kept: [kept] })))
    const ends = new Set<string>()
    for (const order of [[0, 1, 2, 3], [3, 2, 1, 0], [1, 3, 0, 2], [2, 0, 3, 1]]) {
      let have = first
      for (const at of order) have = (await take(have, twins[at])) ?? have
      ends.add(await listHash(bodyOf(have)))
    }
    expect(ends.size).toBe(1)
    const ranked = await Promise.all(twins.map(async list => ({ list, rank: await rankOf(bodyOf(list)) })))
    expect(await listHash(bodyOf([...ranked].sort((a, b) => compareRank(a.rank, b.rank)).at(-1)!.list))).toBe([...ends][0])
  })

  it('refuses a list of another group even if it ranks higher, and never takes a removed phone back (H9)', async () => {
    const removed = await admin(first, { phones: first.phones.filter(({ id }) => id !== g.ben.id), removed: [{ id: g.ben.id, name: 'Ben’s phone', at: 5, keys: g.ben.entry.keys }] })
    expect(await take(first, removed)).not.toBeNull()
    expect(() => addPhone(bodyOf(removed), g.ben.entry)).toThrow('removed')
    // A hand-made list that lists Ben again, or forgets that he was removed.
    expect(await take(removed, await admin(removed, { phones: first.phones }))).toBeNull()
    expect(await take(removed, await admin(removed, { removed: [] }))).toBeNull()
    expect(await take(removed, await admin(removed, { phones: [...removed.phones, g.cleo.entry].sort((a, b) => (a.id < b.id ? -1 : 1)) }))).not.toBeNull()
  })
})

describe('the recovery code', () => {
  /** A new admin by the recovery code: the same phone here, with its own new hardware key. */
  const recover = async (list: MemberList, changes: Parameters<typeof nextList>[1] = {}) =>
    signListWithRecovery(recoveredList(bodyOf(list), changes), (await g.recoveryKeys())!)

  it('outranks the admin: a recovered list wins over a higher version at the old term, and the old admin can’t sign any more', async () => {
    const ahead = await admin(await admin(await admin(first)))
    const recovered = await recover(first, { admin: { ...first.admin, phone: g.ben.id, passkeys: [listKey(g.stranger)] } })
    expect(recovered.term).toBe(1)
    expect(recovered.version).toBeLessThan(ahead.version)
    expect(await take(ahead, recovered)).toEqual(recovered)
    // The old admin keeps signing at term 0: refused by everyone who has the recovered list, whatever the version.
    expect(await take(recovered, await admin(ahead, { kept: ['x'] }))).toBeNull()
    // The new admin signs from term 1 on, with the phone and key the recovered list names.
    const next = await g.signAsAdmin(nextList(bodyOf(recovered), {}), g.stranger, g.ben.keys)
    expect(await take(recovered, next)).not.toBeNull()
    // The old admin's phone and hardware key no longer count.
    expect(await take(recovered, await g.signAsAdmin(nextList(bodyOf(recovered), { admin: first.admin })))).toBeNull()
  })

  it('needs the real recovery key: a made-up one, or the admin’s signatures at a higher term are refused', async () => {
    const otherCode = newRecoveryCode()
    const other = await makeRecoveryKeys(1, otherCode, GROUP)
    const forged = await signListWithRecovery(recoveredList(bodyOf(first), {}), (await openRecoveryKeys(otherCode, GROUP, other.box))!)
    expect(await take(first, forged)).toBeNull()
    const byAdmin = await g.signAsAdmin({ ...nextList(g.body, {}), term: 1 })
    expect(await take(first, byAdmin)).toBeNull()
    const phoneOnly = await signListWithRecovery(recoveredList(bodyOf(first), {}), g.ada.keys)
    expect(await take(first, phoneOnly)).toBeNull()
    // The recovery signature doesn't count at the same term.
    expect(await take(first, { ...(await recover(first)), term: 0 })).toBeNull()
  })

  it('replaces both hardware keys and the recovery code', async () => {
    const code = newRecoveryCode()
    const fresh = await makeRecoveryKeys(1, code, GROUP)
    const recovered = await recover(first, { admin: { ...first.admin, passkeys: [listKey(g.stranger)] }, recovery: { keys: wireKeys(fresh.keys), box: fresh.box } })
    expect(await take(first, recovered)).not.toBeNull()
    // The old code now signs nothing: a list signed by the old recovery key is refused by anyone who has the new list.
    expect(await take(recovered, await recover(recovered))).toBeNull()
    const again = await signListWithRecovery(recoveredList(bodyOf(recovered), {}), (await openRecoveryKeys(code, GROUP, fresh.box))!)
    expect(await take(recovered, again)).not.toBeNull()
  })
})

describe('the lowest suite', () => {
  const SUITE_2 = { id: 2, curve: 'P-384' as const, hash: 'SHA-384' as const, order: 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFC7634D81F4372DDF581A0DB248B0A77AECEC196ACCC52973n }

  it('only goes up, and then the phones still on suite 1 have to go', async () => {
    SUITES[2] = SUITE_2
    const ada2 = await makeUpPhone('Ada’s phone, suite 2', DAY, 2)
    const recovery2 = await makeRecoveryKeys(2, g.code, GROUP)
    // Signed by the suite 1 admin, naming the same person's suite 2 phone as the new admin.
    const raised = await g.signAsAdmin(nextList(g.body, {
      lowestSuite: 2, phones: [ada2.entry], removed: [g.ada, g.ben].map(({ id, entry }) => ({ id, name: 'Gone', at: 5, keys: entry.keys })).sort((a, b) => (a.id < b.id ? -1 : 1)), admin: { ...g.body.admin, phone: ada2.id },
      recovery: { keys: wireKeys(recovery2.keys), box: recovery2.box },
    }))
    expect(await take(first, raised)).not.toBeNull()
    // Suite 1 phones can't stay on a list whose lowest suite is 2.
    expect(await take(first, await admin(first, { lowestSuite: 2 }))).toBeNull()
    // Never down again, and a list signed in a suite below the floor is refused.
    const down = await g.signAsAdmin(nextList(bodyOf(raised), { suite: 2, lowestSuite: 1 }), g.keyA, ada2.keys)
    expect(await take(raised, down)).toBeNull()
    const sameFloor = await g.signAsAdmin(nextList(bodyOf(raised), { suite: 2 }), g.keyA, ada2.keys)
    expect(await take(raised, sameFloor)).not.toBeNull()
    expect(await take(raised, { ...sameFloor, suite: 1 })).toBeNull()
  })

  it('refuses a list in an unknown suite as a list that is not one, never a throw', async () => {
    expect(await take(first, { ...(await admin(first)), suite: 2 })).toBeNull()
    expect(await readList({ ...(sent(first) as object), lowestSuite: 2 })).toBeNull()
  })
})

describe('building the next list', () => {
  it('raises the version by one, keeps the sets in order and leaves the signatures out', async () => {
    const body = nextList(bodyOf(first), { kept: ['b', 'a', 'b'] })
    expect(body).toMatchObject({ version: 2, term: 0, kept: ['a', 'b'] })
    expect(body).not.toHaveProperty('signatures')
    expect((await take(first, await g.signAsAdmin(body)))?.version).toBe(2)
    expect(() => addPhone(bodyOf(first), g.ben.entry)).toThrow('already')
    expect(() => removePhones(bodyOf(first), [g.ada.id], [])).toThrow('hand the role on')
    expect(addPhone(bodyOf(first), g.cleo.entry).phones).toHaveLength(3)
    // A phone signs in its own suite only.
    await expect(signList({ ...body, suite: 2 }, g.ben.keys, g.keyA.assert)).rejects.toThrow('own suite')
    await expect(signListWithRecovery({ ...body, suite: 2 }, g.ben.keys)).rejects.toThrow('own suite')
  })
})
