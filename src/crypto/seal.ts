import { pack, toBase64Url, unpack, utf8, type Bytes } from './bytes'
import { ecdh, type PhoneKeys, type PublicKeys } from './keys'
import { domainTag, suiteOf, type Suite } from './suite'

/**
 * Sealing: only the phone the box is for can open it. A box is `<suite>.<fresh public key>.<iv>.<encrypted>` (see `pack`). The sender makes a fresh
 * ECDH key for each box, so a later leak of the sender's keys opens nothing. In suite 1 it is ECDH, HKDF and AES-256-GCM;
 * AES is the part a quantum computer doesn't threaten (section 6 of docs/members-design.md), ECDH is the part that will go hybrid.
 */

/** HKDF of some secret bytes with the suite and the purpose's tag, to an AES-256-GCM key. `context` binds it to who it is for. */
export async function aesKey(suite: Suite, purpose: string, secret: Bytes, context: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey'])
  const info = utf8(`${suite.id}\n${domainTag(purpose)}\n${context}`)
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: suite.hash, salt: new Uint8Array(), info }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

/** `[iv, encrypted]`. A new random iv for every box. */
export async function encrypt(key: CryptoKey, plain: Bytes): Promise<[Bytes, Bytes]> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  return [iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain))]
}

/** null if the key is wrong or anything was changed. */
export async function decrypt(key: CryptoKey, iv: Bytes, encrypted: Bytes): Promise<Bytes | null> {
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, encrypted))
  } catch {
    return null
  }
}

/** The whole ECDH secret of each curve, never a fixed size. */
const SECRET_BITS: Record<Suite['curve'], number> = { 'P-256': 256, 'P-384': 384 }

/** The key both sides work out. It depends on both public keys, so a box can't be moved to another recipient. */
async function sharedKey(suite: Suite, own: CryptoKey, other: Bytes, fresh: Bytes, recipient: Bytes): Promise<CryptoKey> {
  const otherKey = await crypto.subtle.importKey('raw', other, ecdh(suite), false, [])
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: otherKey }, own, SECRET_BITS[suite.curve]))
  return aesKey(suite, 'seal', secret, `${toBase64Url(fresh)}\n${toBase64Url(recipient)}`)
}

export async function seal(to: PublicKeys, bytes: Bytes): Promise<string> {
  const suite = suiteOf(to.suite)
  const fresh = await crypto.subtle.generateKey(ecdh(suite), false, ['deriveBits'])
  const freshPublic = new Uint8Array(await crypto.subtle.exportKey('raw', fresh.publicKey))
  const [iv, encrypted] = await encrypt(await sharedKey(suite, fresh.privateKey, to.seal, freshPublic, to.seal), bytes)
  return pack(suite.id, freshPublic, iv, encrypted)
}

/** null if the box isn't for these keys, is damaged or is of another suite (a made-up suite number included). */
export async function open(keys: PhoneKeys, box: string): Promise<Bytes | null> {
  const packed = unpack(box, 3)
  if (!packed || packed.suite !== keys.suite) return null
  const suite = suiteOf(packed.suite)
  const [freshPublic, iv, encrypted] = packed.parts
  try {
    const own = new Uint8Array(await crypto.subtle.exportKey('raw', keys.seal.publicKey))
    return await decrypt(await sharedKey(suite, keys.seal.privateKey, freshPublic, freshPublic, own), iv, encrypted)
  } catch {
    return null
  }
}
