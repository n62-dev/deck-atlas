import { toBase64Url, type Bytes } from './bytes'
import { CONNECTION_CURVE, trysteroUserId, type PhoneKeys, type PublicKeys } from './keys'
import { decodeKeys, type ListBody } from './list'

/**
 * A phone's identity on the line (Trystero 0.27.0, `identity` of `joinRoom`): our own key instead of one Trystero makes, so that the user id every
 * message carries is the phone's own, and the member list can say who may be heard (findings section 3). The key is the phone's connection key: in
 * suite 1 the signing key itself, in a later suite a P-256 key of its own (`PhoneKeys.connection`). Nothing is signed with it but Trystero's own handshake.
 */

/** What Trystero's `identity` option takes (its `UserIdentity`, without the parts it fills in). */
export interface LineIdentity {
  userId: string
  signPubJwk: JsonWebKey
  /** ECDSA P-256 over SHA-256, 64 bytes (`r` then `s`), as WebCrypto gives it. */
  sign: (payload: Uint8Array) => Promise<Bytes>
}

/** The public connection key of a phone as a P-256 JWK; null if it isn't an uncompressed P-256 point. */
export function connectionJwk(keys: PublicKeys): JsonWebKey | null {
  const raw = keys.connection ?? keys.sign
  if (raw.length !== 65 || raw[0] !== 4) return null
  return { kty: 'EC', crv: 'P-256', x: toBase64Url(raw.subarray(1, 33)), y: toBase64Url(raw.subarray(33)) }
}

/** The user id Trystero shows for this phone, which a message from it carries; null if the connection key isn't a P-256 point. */
export async function userIdOf(keys: PublicKeys): Promise<string | null> {
  const jwk = connectionJwk(keys)
  return jwk && await trysteroUserId(jwk)
}

/** Only Trystero's own handshake is signed with the connection key (its payloads start with `trystero:`; ours with a suite number), so nobody can make it sign anything else. */
const isTrysteroPayload = (payload: Uint8Array) => /^(\["|)trystero:/.test(new TextDecoder().decode(payload.subarray(0, 24)))

export async function lineIdentity(keys: PhoneKeys, publicKeys: PublicKeys): Promise<LineIdentity> {
  const jwk = connectionJwk(publicKeys)
  const pair = keys.connection ?? keys.sign
  if (!jwk) throw new RangeError('The connection key has to be P-256')
  return {
    userId: await trysteroUserId(jwk),
    signPubJwk: jwk,
    sign: async payload => {
      if (!isTrysteroPayload(payload)) throw new RangeError('Only Trystero’s handshake is signed with the connection key')
      return new Uint8Array(await crypto.subtle.sign({ name: CONNECTION_CURVE.name, hash: 'SHA-256' }, pair.privateKey, payload as Bytes))
    },
  }
}

/** The user ids of the phones on the list, each with its phone id: who is heard. Never a throw; a phone whose key isn't usable is left out. */
export async function listedUsers(list: Pick<ListBody, 'phones'>): Promise<Map<string, string>> {
  const users = new Map<string, string>()
  for (const { id, keys } of list.phones) {
    const decoded = decodeKeys(keys)
    const userId = decoded && await userIdOf(decoded)
    if (userId) users.set(userId, id)
  }
  return users
}


/** The user ids of the phones the list removed (the door sends them the list, section 4). Never a throw; a phone whose key isn't usable is left out. */
export async function removedUsers(list: Pick<ListBody, 'removed'>): Promise<Set<string>> {
  const users = new Set<string>()
  for (const { keys } of list.removed) {
    const decoded = decodeKeys(keys)
    const userId = decoded && await userIdOf(decoded)
    if (userId) users.add(userId)
  }
  return users
}
