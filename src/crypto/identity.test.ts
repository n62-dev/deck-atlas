import { joinRoom } from 'trystero'
import { expect, it } from 'vitest'
import { toBase64Url } from './bytes'
import { lineIdentity, listedUsers, userIdOf } from './identity'
import { makePhoneKeys, publicKeysOf, trysteroUserId } from './keys'
import { makeUpGroup } from './made-up-list'
import { SUITES } from './suite'

it('gives a phone the user id of its connection key, which is Trystero’s own id for that key, and a signature Trystero accepts', async () => {
  const keys = await makePhoneKeys(1)
  const publicKeys = await publicKeysOf(keys)
  const identity = await lineIdentity(keys, publicKeys)
  expect(identity.userId).toBe(await trysteroUserId(identity.signPubJwk))
  expect(identity.userId).toBe(await userIdOf(publicKeys))
  expect(identity.signPubJwk).toMatchObject({ kty: 'EC', crv: 'P-256' })
  const payload = new TextEncoder().encode('["trystero:id-hs:v1","made up"]')
  const signature = await identity.sign(payload)
  expect(signature).toHaveLength(64)
  const key = await crypto.subtle.importKey('jwk', identity.signPubJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
  expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature, payload)).toBe(true)
  // Trystero checks the identity itself when the room is joined (id against key, then a test signature); a wrong one is reported, not thrown.
  const errors: string[] = []
  const room = joinRoom({ appId: 'made-up.invalid', identity, relayConfig: { urls: ['wss://relay.invalid'], warnOnRelayFailure: false } }, 'made-up-room')
  room.onError(error => void errors.push(error.code))
  expect((await room.getSelf()).userId).toBe(identity.userId)
  await room.leave()
  expect(errors).not.toContain('identity-failed')
})

it('signs only what Trystero’s handshake asks for, never something that could pass for an edit, a list or a gift', async () => {
  const keys = await makePhoneKeys(1)
  const identity = await lineIdentity(keys, await publicKeysOf(keys))
  for (const text of ['1\ndeck-atlas:edit:v1\n{}', '', 'x trystero:', '{"trystero:":1}', '[ "trystero:x"]']) await expect(identity.sign(new TextEncoder().encode(text))).rejects.toThrow(RangeError)
  await expect(identity.sign(new TextEncoder().encode('trystero:identity-self-test:v1'))).resolves.toHaveLength(64)
})

it('has the connection key of its own in a suite whose signing key is not P-256, and uses it for the user id', async () => {
  SUITES[2] = { id: 2, curve: 'P-384', hash: 'SHA-384', order: 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFC7634D81F4372DDF581A0DB248B0A77AECEC196ACCC52973n }
  try {
    const keys = await makePhoneKeys(2)
    const publicKeys = await publicKeysOf(keys)
    expect(publicKeys.sign).toHaveLength(97)
    expect(publicKeys.connection).toHaveLength(65)
    const identity = await lineIdentity(keys, publicKeys)
    expect(identity.signPubJwk.x).toBe(toBase64Url(publicKeys.connection!.subarray(1, 33)))
    expect(identity.userId).toBe(await trysteroUserId(identity.signPubJwk))
    // A suite 1 phone has no key of its own for it.
    expect((await publicKeysOf(await makePhoneKeys(1))).connection).toBeUndefined()
  } finally {
    delete SUITES[2]
  }
})

it('lists the user ids of the phones on the list, with their phone ids, and nobody else', async () => {
  const g = await makeUpGroup()
  const users = await listedUsers(g.body)
  expect([...users.values()].sort()).toEqual([g.ada.id, g.ben.id].sort())
  expect(users.get((await userIdOf(await publicKeysOf(g.ada.keys)))!)).toBe(g.ada.id)
  expect(users.has((await userIdOf(await publicKeysOf(g.cleo.keys)))!)).toBe(false)
  expect(await userIdOf({ suite: 1, sign: new Uint8Array(10), seal: new Uint8Array(65) })).toBeNull()
})
