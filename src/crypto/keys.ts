import { toBase64Url, utf8, type Bytes } from './bytes'
import { hashData, suiteOf, type Suite } from './suite'

/** One phone's keys for one suite. The private keys can't be exported, and live only in this phone's database. */
export interface PhoneKeys {
  suite: number
  sign: CryptoKeyPair
  seal: CryptoKeyPair
}

/** What the others get to see: the raw public keys. Whole keys, never sizes: a hybrid suite's keys are much longer. */
export interface PublicKeys {
  suite: number
  sign: Bytes
  seal: Bytes
}

export const ecdsa = (suite: Suite) => ({ name: 'ECDSA', namedCurve: suite.curve })
export const ecdh = (suite: Suite) => ({ name: 'ECDH', namedCurve: suite.curve })

export async function makePhoneKeys(suiteId: number): Promise<PhoneKeys> {
  const suite = suiteOf(suiteId)
  return {
    suite: suite.id,
    sign: await crypto.subtle.generateKey(ecdsa(suite), false, ['sign', 'verify']),
    seal: await crypto.subtle.generateKey(ecdh(suite), false, ['deriveBits']),
  }
}

export async function publicKeysOf(keys: PhoneKeys): Promise<PublicKeys> {
  const raw = async (key: CryptoKey): Promise<Bytes> => new Uint8Array(await crypto.subtle.exportKey('raw', key))
  return { suite: keys.suite, sign: await raw(keys.sign.publicKey), seal: await raw(keys.seal.publicKey) }
}

/** What the member list calls a phone: the hash of its public keys (with suite and tag), as text. */
export async function phoneId(keys: PublicKeys): Promise<string> {
  return toBase64Url(await hashData(suiteOf(keys.suite), 'phone', { sign: toBase64Url(keys.sign), seal: toBase64Url(keys.seal) }))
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

// A database of its own, one entry per suite, since a phone can hold keys of two suites while the group changes over.
const DATABASE = 'deck-atlas-keys'
const STORE = 'keys'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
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

export async function savePhoneKeys(keys: PhoneKeys): Promise<void> {
  await inStore('readwrite', store => store.put(keys, keys.suite))
}

/** undefined if this phone has no keys of that suite yet. */
export async function loadPhoneKeys(suite: number): Promise<PhoneKeys | undefined> {
  return inStore('readonly', store => store.get(suite))
}
