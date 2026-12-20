import { createHash } from 'node:crypto'
import { beforeAll, expect, it } from 'vitest'
import { pack, toBase64Url, unpack, utf8 } from './bytes'
import { makePhoneKeys, publicKeysOf, type PhoneKeys, type PublicKeys } from './keys'
import { editId, sign, verify } from './sign'
import { SUITE_1, UnknownSuiteError } from './suite'

// Made up: an edit as the replay will have it, and two phones.
const EDIT = { group: 'made-up-group', record: 'decks/made-up-deck', signer: 'made-up-phone', fields: { label: 'Made-up deck', colours: ['G', 'U'] }, time: 1000 }
// What is signed for EDIT, written out by hand: the suite, the tag, then the data with its fields in order.
const EDIT_TEXT = '1\ndeck-atlas:edit:v1\n{"fields":{"colours":["G","U"],"label":"Made-up deck"},"group":"made-up-group","record":"decks/made-up-deck","signer":"made-up-phone","time":1000}'
let ada: PhoneKeys, adaPublic: PublicKeys, ben: PhoneKeys, benPublic: PublicKeys

beforeAll(async () => {
  ;[ada, ben] = await Promise.all([makePhoneKeys(1), makePhoneKeys(1)])
  ;[adaPublic, benPublic] = await Promise.all([publicKeysOf(ada), publicKeysOf(ben)])
})

/** The same signature with its `s` turned into the other valid one, `order - s`, which WebCrypto accepts as well. */
function flipped(signature: string): string {
  const { suite, parts: [raw] } = unpack(signature, 1)!
  const half = raw.length / 2
  let s = [...raw.slice(half)].reduce((sum, byte) => (sum << 8n) | BigInt(byte), 0n)
  s = SUITE_1.order - s
  const out = new Uint8Array(raw)
  for (let at = raw.length - 1; at >= half; at--, s >>= 8n) out[at] = Number(s & 0xFFn)
  return pack(suite, out)
}

it('signs and verifies, with the suite first and 64 bytes of signature in suite 1', async () => {
  const signature = await sign(ada, 'edit', EDIT)
  expect(signature).toMatch(/^1\.[A-Za-z0-9_-]{86}$/)
  expect(await verify(adaPublic, 'edit', EDIT, signature)).toBe(true)
  expect(await verify(adaPublic, 'edit', { ...EDIT, fields: { colours: ['G', 'U'], label: 'Made-up deck' } }, signature)).toBe(true) // field order is no matter
})

it('refuses another phone’s key, another purpose, other data and a changed byte', async () => {
  const signature = await sign(ada, 'edit', EDIT)
  expect(await verify(benPublic, 'edit', EDIT, signature)).toBe(false)
  expect(await verify(adaPublic, 'list', EDIT, signature)).toBe(false)
  expect(await verify(adaPublic, 'edit', { ...EDIT, group: 'another-group' }, signature)).toBe(false)
  expect(await verify(adaPublic, 'edit', { ...EDIT, time: 1001 }, signature)).toBe(false)
  const raw = unpack(signature, 1)!.parts[0]
  raw[10] ^= 1
  expect(await verify(adaPublic, 'edit', EDIT, pack(1, raw))).toBe(false)
})

it('refuses a signature with the wrong suite, also one this app does not know, without throwing', async () => {
  const [, text] = (await sign(ada, 'edit', EDIT)).split('.')
  expect(await verify(adaPublic, 'edit', EDIT, `1.${text}`)).toBe(true)
  expect(await verify(adaPublic, 'edit', EDIT, `2.${text}`)).toBe(false)
  expect(await verify(adaPublic, 'edit', EDIT, `999999.${text}`)).toBe(false)
  await expect(verify({ ...adaPublic, suite: 7 }, 'edit', EDIT, `7.${text}`)).rejects.toThrow(UnknownSuiteError)
  expect(await verify({ ...adaPublic, suite: 2 }, 'edit', EDIT, `1.${text}`)).toBe(false)
})

it('refuses what is not a signature', async () => {
  const signature = await sign(ada, 'edit', EDIT)
  for (const bad of ['', '1', '1.', '1.AAAA', `${signature}.AA`, signature.replace('1.', '1.='), signature.slice(0, -2)]) {
    expect(await verify(adaPublic, 'edit', EDIT, bad)).toBe(false)
  }
})

it('only makes signatures with a low s, and refuses the high twin of one', async () => {
  const signature = await sign(ada, 'edit', EDIT)
  const twin = flipped(signature)
  expect(twin).not.toBe(signature)
  // WebCrypto itself accepts the twin, over exactly the bytes written out above, so it is our rule that refuses it.
  const key = await crypto.subtle.importKey('raw', adaPublic.sign, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
  expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, unpack(twin, 1)!.parts[0], utf8(EDIT_TEXT))).toBe(true)
  expect(await verify(adaPublic, 'edit', EDIT, twin)).toBe(false)
  for (let round = 0; round < 40; round++) {
    const made = await sign(ada, 'edit', { round })
    expect(flipped(flipped(made))).toBe(made)
    expect(await verify(adaPublic, 'edit', { round }, made)).toBe(true)
    expect(await verify(adaPublic, 'edit', { round }, flipped(made))).toBe(false)
  }
})

it('rejects a purpose that is not a plain word, so tags stay unambiguous', async () => {
  await expect(sign(ada, 'edit\n1', EDIT)).rejects.toThrow(RangeError)
  await expect(sign(ada, 'Edit', EDIT)).rejects.toThrow(RangeError)
})

it('gives an edit the same id every time, from what is signed and never from the signature', async () => {
  const id = await editId(1, EDIT)
  expect(id).toBe(await editId(1, { ...EDIT, fields: { colours: ['G', 'U'], label: 'Made-up deck' } }))
  expect(id).not.toBe(await editId(1, { ...EDIT, time: 1001 }))
  // Worked out a second way, and fixed, so a change to what is hashed shows up: ids are stored and compared between phones for years.
  expect(id).toBe(toBase64Url(createHash('sha256').update(EDIT_TEXT).digest()))
  expect(id).toBe('IErcWZvKH7wVhniy_FxA52o4atgv-P5ayKcstEByNIE')
  // Two signatures of the same edit differ (ECDSA picks a number each time), the id doesn't.
  expect(await sign(ada, 'edit', EDIT)).not.toBe(await sign(ada, 'edit', EDIT))
})
