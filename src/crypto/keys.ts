import { toBase64Url, utf8, type Bytes } from './bytes'
import { hasOwnConnectionKey, hashData, suiteOf, type Suite } from './suite'

/** One phone's keys for one suite. The private keys can't be exported, and live only in this phone's database. */
export interface PhoneKeys {
  suite: number
  sign: CryptoKeyPair
  seal: CryptoKeyPair
  /** Only in a suite with a connection key of its own (`hasOwnConnectionKey`): ECDSA P-256, for Trystero. Else the signing key is it. */
  connection?: CryptoKeyPair
}

/** What the others get to see: the raw public keys. Whole keys, never sizes: a hybrid suite's keys are much longer. */
export interface PublicKeys {
  suite: number
  sign: Bytes
  seal: Bytes
  connection?: Bytes
}

export const ecdsa = (suite: Suite) => ({ name: 'ECDSA', namedCurve: suite.curve })
export const ecdh = (suite: Suite) => ({ name: 'ECDH', namedCurve: suite.curve })

/** The connection key is P-256 whatever the suite: Trystero's identity can be nothing else. */
export const CONNECTION_CURVE = { name: 'ECDSA', namedCurve: 'P-256' } as const

export async function makePhoneKeys(suiteId: number): Promise<PhoneKeys> {
  const suite = suiteOf(suiteId)
  return {
    suite: suite.id,
    sign: await crypto.subtle.generateKey(ecdsa(suite), false, ['sign', 'verify']),
    seal: await crypto.subtle.generateKey(ecdh(suite), false, ['deriveBits']),
    ...(hasOwnConnectionKey(suite) && { connection: await crypto.subtle.generateKey(CONNECTION_CURVE, false, ['sign', 'verify']) }),
  }
}

export async function publicKeysOf(keys: PhoneKeys): Promise<PublicKeys> {
  const raw = async (key: CryptoKey): Promise<Bytes> => new Uint8Array(await crypto.subtle.exportKey('raw', key))
  return { suite: keys.suite, sign: await raw(keys.sign.publicKey), seal: await raw(keys.seal.publicKey), ...(keys.connection && { connection: await raw(keys.connection.publicKey) }) }
}

/**
 * What the member list calls a phone: the hash of its public keys (with suite and tag), as text. The connection key is part of it when there is one, so
 * the id (and the list, which holds the keys) commits to the key that proves who is on the line; in suite 1 the ids are as they were without it.
 */
export async function phoneId(keys: PublicKeys): Promise<string> {
  const { sign, seal, connection } = keys
  return toBase64Url(await hashData(suiteOf(keys.suite), 'phone', { sign: toBase64Url(sign), seal: toBase64Url(seal), ...(connection && { connection: toBase64Url(connection) }) }))
}

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

/**
 * The user id Trystero 0.27.0 gives a P-256 connection key (identity.mjs): base62 of SHA-256 of `trystero:uid:v1:<x>.<y>`, 22 characters.
 * Trystero refuses an identity whose id doesn't match its key, so a test compares this with Trystero's own.
 */
export async function trysteroUserId(jwk: JsonWebKey): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(`trystero:uid:v1:${jwk.x}.${jwk.y}`)))
  let value = digest.reduce((sum, byte) => (sum << 8n) | BigInt(byte), 0n) % 62n ** 22n
  let id = ''
  for (let place = 0; place < 22; place++, value /= 62n) id = BASE62[Number(value % 62n)] + id
  return id
}

// A database of its own, one entry for each group and suite: a phone has keys of its own in every group (a phone in two groups can't be told from two phones),
// and can hold keys of two suites while a group changes over. The group comes first in the key, so one group's keys are one key range.
const DATABASE = 'deck-atlas-keys'
const STORE = 'keys'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 2)
    request.onupgradeneeded = () => {
      // Version 1 held one key set for the whole phone; nothing live has it, so it just goes.
      if (request.result.objectStoreNames.contains(STORE)) request.result.deleteObjectStore(STORE)
      request.result.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function inStore<T>(mode: IDBTransactionMode, use: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = use(database.transaction(STORE, mode).objectStore(STORE))
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  } finally {
    database.close()
  }
}

/**
 * Keeps this phone's keys for a group, unless it has keys of that suite there already (two windows, or a second go at a join): then false, and the first ones stay.
 * Never replaces: the keys are what the list names, so a second set would lock the phone out.
 */
export async function addGroupKeys(group: string, keys: PhoneKeys): Promise<boolean> {
  try {
    await inStore('readwrite', store => store.add(keys, [group, keys.suite]))
    return true
  } catch (error) {
    if ((error as DOMException).name === 'ConstraintError') return false
    throw error
  }
}

/** undefined if this phone has no keys of that suite in that group. Makes nothing. */
export async function loadGroupKeys(group: string, suite: number): Promise<PhoneKeys | undefined> {
  return inStore('readonly', store => store.get([group, suite]))
}

/** Forgets every suite of this group's keys, and nothing of another group's. */
export async function deleteGroupKeys(group: string): Promise<void> {
  await inStore('readwrite', store => store.delete(IDBKeyRange.bound([group], [group, []])))
}
