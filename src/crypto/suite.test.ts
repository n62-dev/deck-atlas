import { afterEach, expect, it } from 'vitest'
import { domainTag, hashData, isKnownSuite, signedBytes, SUITE_1, suiteOf, SUITES, UnknownSuiteError } from './suite'
import { toBase64Url } from './bytes'
import { editId, sign, verify } from './sign'
import { seal, open } from './seal'
import { addGroupKeys, loadGroupKeys, makePhoneKeys, phoneId, publicKeysOf } from './keys'
import { newRecoveryCode, openRecoveryKey, sealRecoveryKey } from './recovery'

afterEach(() => { delete SUITES[2] })

it('knows suite 1 and no other', () => {
  expect([isKnownSuite(1), isKnownSuite(2), isKnownSuite(0), isKnownSuite(1.5), isKnownSuite(NaN)]).toEqual([true, false, false, false, false])
  expect(suiteOf(1)).toBe(SUITE_1)
  expect(() => suiteOf(2)).toThrow(UnknownSuiteError)
  expect(() => suiteOf(2)).toThrow('Unknown suite 2: update the app')
})

it('tags everything with our own name, a purpose and a version, and refuses a purpose that is not a word', () => {
  expect(domainTag('edit')).toBe('deck-atlas:edit:v1')
  expect(domainTag('join-room')).toBe('deck-atlas:join-room:v1')
  for (const bad of ['', 'Edit', 'a:b', 'a\nb', '-a', 'a-', 'a_b', 'a1']) expect(() => domainTag(bad)).toThrow(RangeError)
})

it('starts what is signed with the suite number and our tag, so it can never start with Trystero’s `trystero:`', () => {
  const text = new TextDecoder().decode(signedBytes(SUITE_1, 'edit', { b: 1, a: 2 }))
  expect(text).toBe('1\ndeck-atlas:edit:v1\n{"a":2,"b":1}')
  expect(text.startsWith('trystero:')).toBe(false)
})

it('hashes the same data to different hashes for another purpose, and to the same hash every time', async () => {
  const data = { made: 'up' }
  expect(await hashData(SUITE_1, 'edit', data)).toEqual(await hashData(SUITE_1, 'edit', data))
  expect(await hashData(SUITE_1, 'edit', data)).not.toEqual(await hashData(SUITE_1, 'timeline', data))
})

// A made-up suite 2 with other sizes everywhere (P-384: 96-byte signatures, 97-byte public keys, SHA-384). Nothing may assume suite 1.
const SUITE_2 = {
  id: 2,
  curve: 'P-384' as const,
  hash: 'SHA-384' as const,
  order: 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFC7634D81F4372DDF581A0DB248B0A77AECEC196ACCC52973n,
}

it('works with a made-up suite 2 as it does with suite 1, and keeps the two apart', async () => {
  SUITES[2] = SUITE_2
  const [one, two] = [await makePhoneKeys(1), await makePhoneKeys(2)]
  const [onePublic, twoPublic] = [await publicKeysOf(one), await publicKeysOf(two)]
  expect([onePublic.sign.length, twoPublic.sign.length]).toEqual([65, 97])

  // Signing: longer signatures, and one suite's never counts for the other, with the right key either.
  const data = { group: 'made-up-group', time: 1 }
  const signature = await sign(two, 'edit', data)
  expect(signature).toMatch(/^2\.[A-Za-z0-9_-]{128}$/)
  expect(await verify(twoPublic, 'edit', data, signature)).toBe(true)
  expect(await verify(onePublic, 'edit', data, signature)).toBe(false)
  expect(await verify(twoPublic, 'edit', data, `1.${signature.slice(2)}`)).toBe(false)
  expect(await verify(twoPublic, 'edit', data, await sign(one, 'edit', data))).toBe(false)
  for (let round = 0; round < 20; round++) expect(await verify(twoPublic, 'edit', { round }, await sign(two, 'edit', { round }))).toBe(true)
  expect(await editId(2, data)).not.toBe(await editId(1, data))
  expect(toBase64Url(await hashData(SUITE_2, 'edit', data))).toHaveLength(64) // SHA-384: 48 bytes
  expect(await phoneId(twoPublic)).not.toBe(await phoneId(onePublic))

  // Sealing and the recovery box.
  const secret = crypto.getRandomValues(new Uint8Array(32))
  expect(await open(two, await seal(twoPublic, secret))).toEqual(secret)
  expect(await open(one, await seal(twoPublic, secret))).toBeNull()
  expect(await open(two, await seal(onePublic, secret))).toBeNull()
  const code = newRecoveryCode()
  expect(await openRecoveryKey(code, 'made-up-group', await sealRecoveryKey(2, code, 'made-up-group', secret))).toEqual(secret)

  // A phone keeps keys of both suites at once.
  await addGroupKeys('made-up-group', one)
  await addGroupKeys('made-up-group', two)
  expect([(await loadGroupKeys('made-up-group', 1))!.suite, (await loadGroupKeys('made-up-group', 2))!.suite]).toEqual([1, 2])
})

it('refuses everything of suite 2 again once this app doesn’t know it', async () => {
  SUITES[2] = SUITE_2
  const keys = await makePhoneKeys(2)
  const [signature, box] = [await sign(keys, 'edit', {}), await seal(await publicKeysOf(keys), new Uint8Array(1))]
  const publicKeys = await publicKeysOf(keys)
  delete SUITES[2]
  await expect(verify(publicKeys, 'edit', {}, signature)).rejects.toThrow(UnknownSuiteError)
  await expect(open(keys, box)).rejects.toThrow(UnknownSuiteError)
  await expect(makePhoneKeys(2)).rejects.toThrow(UnknownSuiteError)
  await expect(editId(2, {})).rejects.toThrow(UnknownSuiteError)
  await expect(sealRecoveryKey(2, newRecoveryCode(), 'made-up-group', new Uint8Array(1))).rejects.toThrow(UnknownSuiteError)
})
