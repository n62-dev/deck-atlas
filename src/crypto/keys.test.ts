import { importUserIdentity } from 'trystero'
import { expect, it } from 'vitest'
import { fromBase64Url } from './bytes'
import { loadPhoneKeys, makePhoneKeys, phoneId, publicKeysOf, savePhoneKeys, trysteroUserId } from './keys'
import { sign, verify } from './sign'

it('makes keys whose private halves cannot be exported, and public halves that can', async () => {
  const keys = await makePhoneKeys(1)
  for (const key of [keys.sign.privateKey, keys.seal.privateKey]) {
    expect(key.extractable).toBe(false)
    await expect(crypto.subtle.exportKey('jwk', key)).rejects.toThrow()
  }
  const publicKeys = await publicKeysOf(keys)
  expect(publicKeys.suite).toBe(1)
  expect(publicKeys.sign).not.toEqual(publicKeys.seal)
})

it('names a phone by a hash of its public keys, the same every time and different for another phone', async () => {
  const [one, other] = await Promise.all([makePhoneKeys(1), makePhoneKeys(1)])
  const [id, again, otherId] = [await phoneId(await publicKeysOf(one)), await phoneId(await publicKeysOf(one)), await phoneId(await publicKeysOf(other))]
  expect(fromBase64Url(id)).toHaveLength(32)
  expect(again).toBe(id)
  expect(otherId).not.toBe(id)
})

it('gives the connection key the same user id as Trystero does', async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const identity = await importUserIdentity(await crypto.subtle.exportKey('jwk', pair.privateKey))
  expect(identity.userId).toMatch(/^[0-9A-Za-z]{22}$/)
  expect(await trysteroUserId(await crypto.subtle.exportKey('jwk', pair.publicKey))).toBe(identity.userId)
})

it('keeps the keys in the database of its own, one entry per suite, and they still work', async () => {
  expect(await loadPhoneKeys(1)).toBeUndefined()
  const keys = await makePhoneKeys(1)
  await savePhoneKeys(keys)
  const loaded = (await loadPhoneKeys(1))!
  expect(loaded.suite).toBe(1)
  expect(await loadPhoneKeys(2)).toBeUndefined()
  expect(loaded.sign.privateKey.extractable).toBe(false)
  expect(await verify(await publicKeysOf(keys), 'edit', { a: 1 }, await sign(loaded, 'edit', { a: 1 }))).toBe(true)
})
