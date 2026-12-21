import { beforeAll, expect, it } from 'vitest'
import { toBase64Url } from './bytes'
import { makeGift } from './gift'
import { checkCode, commitTo, joiningRoom, keysOfCode, newJoinNonce, newPairCode, openWelcome, pairLink, pairSuite, readCheckCode, readCommit, readNonce, readPairLink, readWelcome } from './joining'
import { phoneId, publicKeysOf } from './keys'
import { addPhone, bodyOf, listHash, wireKeys, type ListBody, type MemberList } from './list'
import { makeUpGroup, makeUpPhone, sent } from './made-up-list'
import { newGroupSecret } from './secret'
import { hashData, SUITES, suiteOf } from './suite'

let g: Awaited<ReturnType<typeof makeUpGroup>>
let nonces: { admin: string; device: string }
beforeAll(async () => {
  g = await makeUpGroup()
  nonces = { admin: newJoinNonce(), device: newJoinNonce() }
})

const codeOf = async (phone: { keys: Parameters<typeof publicKeysOf>[0] }) => {
  const keys = await publicKeysOf(phone.keys)
  return newPairCode(keys, await phoneId(keys))
}

it('shows a code of 96 characters in suite 1: the suite, a hash of the keys and a room, and reads it back from a link, from text and from another host', async () => {
  const code = await codeOf(g.cleo)
  const link = pairLink(code)
  expect(link).toHaveLength(96)
  expect(link).toMatch(/^https:\/\/atlas\.n62\.dev\/#pair=1\.[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{22}$/)
  expect(readPairLink(link)).toEqual(code)
  expect(readPairLink(link.replace('https://atlas.n62.dev/', 'https://localhost:5173/app/'))).toEqual(code)
  expect(readPairLink(`  ${link.slice(link.indexOf('#pair=') + 6)}\n`)).toEqual(code)
  expect(pairLink(code, 'https://elsewhere.example/app/index.html')).toBe(`https://elsewhere.example/app/#pair=1.${code.hash}.${code.room}`)
  // Nothing that is not a code, and no key in it.
  for (const bad of ['', 'https://atlas.n62.dev/#join=abcd', `${link}.x`, link.replace('#pair=1.', '#pair=0.'), link.slice(0, -3), `#pair=1.${code.hash}`, `#pair=1.short.${code.room}`, `#pair=1.${code.hash}.${'A'.repeat(21)}`]) expect(readPairLink(bad)).toBeNull()
  expect(link).not.toContain(wireKeys(await publicKeysOf(g.cleo.keys)).sign)
})

it('makes a new room and so a new code every time', async () => {
  const [one, two] = [await codeOf(g.cleo), await codeOf(g.cleo)]
  expect(one.hash).toBe(two.hash)
  expect(one.room).not.toBe(two.room)
})

it('gives both phones the same one-time room and check code from the two codes, in either order, and another pair gets others', async () => {
  const [admin, newcomer, other] = [await codeOf(g.ada), await codeOf(g.cleo), await codeOf(g.cleo)]
  expect(await joiningRoom(admin, newcomer)).toEqual(await joiningRoom(newcomer, admin))
  expect(await checkCode(admin, newcomer, nonces)).toBe(await checkCode(newcomer, admin, nonces))
  expect(await joiningRoom(admin, other)).not.toEqual(await joiningRoom(admin, newcomer))
  expect(await checkCode(admin, other, nonces)).not.toBe(await checkCode(admin, newcomer, nonces))
  const check = await checkCode(admin, newcomer, nonces)
  expect(check).toMatch(/^[2-9A-HJ-NP-Z]{4}(-[2-9A-HJ-NP-Z]{4}){3}$/)
  // The check code can't be worked out from the room, which the relays see.
  const room = await joiningRoom(admin, newcomer)
  expect(check.replaceAll('-', '')).not.toBe(room.name.slice(0, 16).toUpperCase())
  expect(room.name).not.toBe(room.password)
})

it('changes the check code when a key hash or a room is swapped on one side, so the spoken check finds it (H5)', async () => {
  const [admin, newcomer, attacker] = [await codeOf(g.ada), await codeOf(g.cleo), await codeOf(g.ben)]
  const honest = await checkCode(admin, newcomer, nonces)
  expect(await checkCode(admin, { ...newcomer, hash: attacker.hash }, nonces)).not.toBe(honest)
  expect(await checkCode(admin, { ...newcomer, room: attacker.room }, nonces)).not.toBe(honest)
  expect(await checkCode({ ...admin, hash: attacker.hash }, newcomer, nonces)).not.toBe(honest)
})

it('changes the check code when either nonce changes, and the codes of the two sides stay in one order', async () => {
  const [admin, newcomer] = [await codeOf(g.ada), await codeOf(g.cleo)]
  const honest = await checkCode(admin, newcomer, nonces)
  expect(await checkCode(admin, newcomer, { ...nonces, admin: newJoinNonce() })).not.toBe(honest)
  expect(await checkCode(admin, newcomer, { ...nonces, device: newJoinNonce() })).not.toBe(honest)
  // The two nonces are not interchangeable: the admin's is the admin's.
  expect(await checkCode(admin, newcomer, { admin: nonces.device, device: nonces.admin })).not.toBe(honest)
  expect(await checkCode(newcomer, admin, nonces)).toBe(honest)
})

it('makes a nonce of 32 random bytes and a commitment to it that is bound to its suite and its tag', async () => {
  const [one, two] = [newJoinNonce(), newJoinNonce()]
  expect(one).not.toBe(two)
  expect(readNonce(one)).toBe(one)
  const suite = suiteOf(1)
  const commit = await commitTo(suite, one)
  expect(readCommit(commit)).toBe(commit)
  expect(await commitTo(suite, one)).toBe(commit)
  expect(await commitTo(suite, two)).not.toBe(commit)
  // Not the hash under another tag, and not under another suite.
  expect(commit).not.toBe(toBase64Url((await hashData(suite, 'check', one)).subarray(0, 32)))
  SUITES[2] = { id: 2, curve: 'P-384', hash: 'SHA-384', order: 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFC7634D81F4372DDF581A0DB248B0A77AECEC196ACCC52973n }
  try {
    const other = await commitTo(suiteOf(2), one)
    expect(other).not.toBe(commit)
    expect(readCommit(other)).toBe(other)
    expect(pairSuite({ ...(await codeOf(g.ada)), suite: 2 }, await codeOf(g.cleo)).id).toBe(1)
  } finally {
    delete SUITES[2]
  }
})

it('reads a nonce or a commitment only as 32 bytes of base64url, and nothing else', async () => {
  const good = newJoinNonce()
  expect(good).toMatch(/^[A-Za-z0-9_-]{43}$/)
  for (const read of [readNonce, readCommit]) {
    expect(read(good)).toBe(good)
    for (const bad of [null, undefined, 1, {}, [], '', good.slice(1), `${good}A`, `${good.slice(0, 42)}!`, `${good.slice(0, 42)}=`, Buffer.alloc(31).toString('base64url'), Buffer.alloc(33).toString('base64url'), Buffer.alloc(48).toString('base64url'), good.replace(/^./, ' ')]) expect(read(bad), String(bad)).toBeNull()
  }
})

it('spreads the check code over all 80 bits: random pairs never repeat and use every character of the alphabet', async () => {
  const seen = new Set<string>()
  const letters = new Set<string>()
  const [a, b] = [await codeOf(g.ada), await codeOf(g.ben)]
  for (let round = 0; round < 300; round++) {
    const check = await checkCode(a, { ...b, room: (await codeOf(g.ben)).room }, nonces)
    seen.add(check)
    for (const letter of check.replaceAll('-', '')) letters.add(letter)
  }
  expect(seen.size).toBe(300)
  expect(letters.size).toBe(32)
})

it('reads a check code as typed or read out: capitals, spaces and dashes do not matter, and nothing outside the alphabet', async () => {
  expect(readCheckCode('k7qm 2xrp-9dfa wt4c')).toBe('K7QM-2XRP-9DFA-WT4C')
  expect(readCheckCode('K7QM2XRP9DFAWT4C')).toBe('K7QM-2XRP-9DFA-WT4C')
  for (const bad of ['', 'K7QM-2XRP-9DFA', 'K7QM-2XRP-9DFA-WT4CC', 'K7QM-2XRP-9DFA-WT40', 'K7QM-2XRP-9DFA-WT4I', 'K7QM-2XRP-9DFA-WT4O', 'K7QM-2XRP-9DFA-WT41']) expect(readCheckCode(bad)).toBeNull()
})

it('takes keys only if they are the ones whose hash was scanned, whole and well formed', async () => {
  const code = await codeOf(g.cleo)
  const wire = wireKeys(await publicKeysOf(g.cleo.keys))
  expect(await keysOfCode(sent(wire), code)).toEqual(await publicKeysOf(g.cleo.keys))
  expect(await keysOfCode(sent(wireKeys(await publicKeysOf(g.ben.keys))), code)).toBeNull()
  expect(await keysOfCode({ ...wire, seal: wire.sign }, code)).toBeNull()
  expect(await keysOfCode({ ...wire, connection: wire.sign }, code)).toBeNull()
  expect(await keysOfCode({ ...wire, suite: 2 }, code)).toBeNull()
  expect(await keysOfCode({ ...wire }, { ...code, suite: 2 })).toBeNull()
  for (const bad of [null, 1, 'x', [], {}, { ...wire, sign: 5 }, { ...wire, sign: '!!' }]) expect(await keysOfCode(bad, code)).toBeNull()
})

it('works out a room and check code in the lower of two suites and refuses a suite it does not know, in words', async () => {
  const [one, other] = [await codeOf(g.ada), await codeOf(g.cleo)]
  await expect(joiningRoom({ ...one, suite: 7 }, { ...other, suite: 8 })).rejects.toThrow('Unknown suite 7')
  SUITES[2] = { id: 2, curve: 'P-384', hash: 'SHA-384', order: 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFC7634D81F4372DDF581A0DB248B0A77AECEC196ACCC52973n }
  try {
    // One phone with keys of both suites shows the code of either; two phones in suite 2 hash with SHA-384 (longer than the room needs).
    const two = { ...other, suite: 2 }
    expect(await joiningRoom(one, two)).toEqual(await joiningRoom(two, one))
    expect(await checkCode({ ...one, suite: 2 }, two, nonces)).toBe(await checkCode(two, { ...one, suite: 2 }, nonces))
    expect((await joiningRoom({ ...one, suite: 2 }, two)).password).toHaveLength(22)
  } finally {
    delete SUITES[2]
  }
})

// --- The welcome ---

const welcome = async (opts: { list?: ListBody; to?: string; secret?: ReturnType<typeof newGroupSecret> } = {}) => {
  const body = opts.list ?? bodyOf(await g.signAsAdmin(addPhone(g.body, g.cleo.entry)))
  const signed = (await g.signAsAdmin(body)) as MemberList
  const gift = await makeGift({ keys: g.ada.keys, list: body, secret: opts.secret ?? newGroupSecret(1), to: [opts.to ?? g.cleo.id] })
  return { list: signed, gift, message: sent({ lists: [signed], gift }) }
}

it('opens a welcome on the list that holds the new phone, the admin whose code was scanned, and a gift for exactly this list', async () => {
  const adminCode = await codeOf(g.ada)
  const { list, message, gift } = await welcome()
  const joined = (await openWelcome(g.cleo.keys, g.cleo.id, adminCode, message))!
  expect(joined.list).toEqual(list)
  expect(joined.gift).toEqual(sent(gift))
  expect(joined.secret.number).toBe(1)
  expect(gift.list).toBe(await listHash(bodyOf(list)))
})

it('refuses a welcome from another admin than the scanned one, without this phone, with a gift for another list, or not signed', async () => {
  const adminCode = await codeOf(g.ada)
  const { list, gift, message } = await welcome()
  expect(await openWelcome(g.cleo.keys, g.cleo.id, await codeOf(g.ben), message)).toBeNull()
  // Ben is on the list but the gift has no box for him.
  expect(await openWelcome(g.ben.keys, g.ben.id, adminCode, message)).toBeNull()
  const stranger = await makeUpPhone('Xena’s phone', 9)
  expect(await openWelcome(stranger.keys, stranger.id, adminCode, message)).toBeNull()
  // A gift made for the list before it (another hash) next to this list.
  const older = await makeGift({ keys: g.ada.keys, list: g.body, secret: newGroupSecret(1), to: [g.ada.id] })
  expect(await openWelcome(g.cleo.keys, g.cleo.id, adminCode, sent({ lists: [list], gift: { ...gift, list: older.list } }))).toBeNull()
  expect(await openWelcome(g.cleo.keys, g.cleo.id, adminCode, sent({ lists: [{ ...list, signatures: {} }], gift }))).toBeNull()
  for (const bad of [null, 1, {}, { lists: [], gift }, { lists: 'x', gift }, { lists: Array(61).fill(list), gift }, { lists: [list] }, { lists: [null], gift }]) expect(await openWelcome(g.cleo.keys, g.cleo.id, adminCode, bad)).toBeNull()
  expect(readWelcome({ lists: [1], gift: 2 })).toEqual({ lists: [1], gift: 2 })
})
