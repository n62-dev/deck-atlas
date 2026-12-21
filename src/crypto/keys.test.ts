import { importUserIdentity } from 'trystero'
import { expect, it } from 'vitest'
import { fromBase64Url } from './bytes'
import { addGroupKeys, deleteGroupKeys, loadGroupKeys, makePhoneKeys, phoneId, publicKeysOf, trysteroUserId } from './keys'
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

it('keeps the keys in the database of its own, one entry for each group and suite, and they still work', async () => {
  expect(await loadGroupKeys('G', 1)).toBeUndefined()
  const keys = await makePhoneKeys(1)
  expect(await addGroupKeys('G', keys)).toBe(true)
  const loaded = (await loadGroupKeys('G', 1))!
  expect(loaded.suite).toBe(1)
  expect(await loadGroupKeys('G', 2)).toBeUndefined()
  expect(loaded.sign.privateKey.extractable).toBe(false)
  expect(await verify(await publicKeysOf(keys), 'edit', { a: 1 }, await sign(loaded, 'edit', { a: 1 }))).toBe(true)
})

it('keeps the keys of two groups apart: another group has none until it is given some, and they differ', async () => {
  const [one, other] = [await makePhoneKeys(1), await makePhoneKeys(1)]
  await addGroupKeys('G2', one)
  await addGroupKeys('H2', other)
  const [inG, inH] = [(await loadGroupKeys('G2', 1))!, (await loadGroupKeys('H2', 1))!]
  expect(await phoneId(await publicKeysOf(inG))).toBe(await phoneId(await publicKeysOf(one)))
  expect(await phoneId(await publicKeysOf(inH))).toBe(await phoneId(await publicKeysOf(other)))
  expect(await phoneId(await publicKeysOf(inG))).not.toBe(await phoneId(await publicKeysOf(inH)))
  expect(await loadGroupKeys('K2', 1)).toBeUndefined()
})

it('keeps the first keys when two windows add for the same group at the same moment: exactly one wins, and loading gives the winner’s (review F12)', async () => {
  const [one, other] = [await makePhoneKeys(1), await makePhoneKeys(1)]
  const won = await Promise.all([addGroupKeys('G3', one), addGroupKeys('G3', other)])
  expect(won.filter(Boolean)).toHaveLength(1)
  const winner = won[0] ? one : other
  expect(await phoneId(await publicKeysOf((await loadGroupKeys('G3', 1))!))).toBe(await phoneId(await publicKeysOf(winner)))
  expect(await addGroupKeys('G3', await makePhoneKeys(1))).toBe(false)
})

it('forgets every suite of one group’s keys and nothing of another’s', async () => {
  await addGroupKeys('G4', await makePhoneKeys(1))
  await addGroupKeys('G4', await makePhoneKeys(1))
  await addGroupKeys('H4', await makePhoneKeys(1))
  await deleteGroupKeys('G4')
  expect(await loadGroupKeys('G4', 1)).toBeUndefined()
  expect(await loadGroupKeys('H4', 1)).toBeDefined()
  await deleteGroupKeys('nothing')
})

it('opening the first version of the key database leaves an empty store, which takes keys again', async () => {
  await new Promise<void>((resolve, reject) => {
    const gone = indexedDB.deleteDatabase('deck-atlas-keys')
    gone.onsuccess = () => resolve()
    gone.onerror = () => reject(gone.error)
  })
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('deck-atlas-keys', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('keys').put({ old: true }, 1)
    request.onsuccess = () => (request.result.close(), resolve())
    request.onerror = () => reject(request.error)
  })
  expect(await loadGroupKeys('G5', 1)).toBeUndefined()
  expect(await addGroupKeys('G5', await makePhoneKeys(1))).toBe(true)
})
