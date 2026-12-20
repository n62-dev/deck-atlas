import { pack, unpack, utf8, type Bytes } from './bytes'
import { ecdh, ecdsa, publicKeysOf, type PhoneKeys, type PublicKeys } from './keys'
import { aesKey, decrypt, encrypt } from './seal'
import { suiteOf } from './suite'

/**
 * The recovery code: 128 random bits, shown once and kept offline. It is never chosen by a person and never shorter, because the box it opens
 * travels with every member list, and anyone who has a list can try codes on it offline.
 */

/** Eight groups of four hexadecimal digits: `1a2b 3c4d ...`. */
export function newRecoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('').match(/.{4}/g)!.join(' ')
}

/** What was typed or pasted, as bytes. null if it isn't 128 bits of hexadecimal (spaces, dashes and capitals don't matter). */
function codeBytes(code: string): Bytes | null {
  const digits = code.toLowerCase().replace(/[\s-]/g, '')
  return /^[0-9a-f]{32}$/.test(digits) ? Uint8Array.from(digits.match(/../g)!, pair => parseInt(pair, 16)) : null
}

/** `<suite>.<iv>.<encrypted>`: the recovery key (any bytes) locked with the code. The group id is part of the key derivation, so a box can't be moved to another group. */
export async function sealRecoveryKey(suiteId: number, code: string, group: string, key: Bytes): Promise<string> {
  const suite = suiteOf(suiteId)
  const bytes = codeBytes(code)
  if (!bytes) throw new RangeError('Not a recovery code')
  const [iv, encrypted] = await encrypt(await aesKey(suite, 'recovery', bytes, group), key)
  return pack(suite.id, iv, encrypted)
}

/** null if the code is wrong or the box was changed. Throws `UnknownSuiteError` for a suite this app doesn't know. */
export async function openRecoveryKey(code: string, group: string, box: string): Promise<Bytes | null> {
  const packed = unpack(box, 2)
  const bytes = codeBytes(code)
  if (!packed) return null
  const suite = suiteOf(packed.suite)
  return bytes && await decrypt(await aesKey(suite, 'recovery', bytes, group), packed.parts[0], packed.parts[1])
}

/**
 * The recovery key of a group: a signing pair and a sealing pair (the group secret is sealed for it, so the code can open backups), made
 * for this suite. The public keys go into the member list, the private ones into the box, locked with the code. Made exportable only here.
 */
export async function makeRecoveryKeys(suiteId: number, code: string, group: string): Promise<{ keys: PublicKeys; box: string }> {
  const suite = suiteOf(suiteId)
  const made = {
    suite: suite.id,
    sign: await crypto.subtle.generateKey(ecdsa(suite), true, ['sign', 'verify']),
    seal: await crypto.subtle.generateKey(ecdh(suite), true, ['deriveBits']),
  }
  const privateKeys = { sign: await crypto.subtle.exportKey('jwk', made.sign.privateKey), seal: await crypto.subtle.exportKey('jwk', made.seal.privateKey) }
  return { keys: await publicKeysOf(made), box: await sealRecoveryKey(suite.id, code, group, utf8(JSON.stringify(privateKeys))) }
}

/** The recovery key from its box, as keys that can't be exported again. null if the code or group is wrong or the box was changed. */
export async function openRecoveryKeys(code: string, group: string, box: string): Promise<PhoneKeys | null> {
  const plain = await openRecoveryKey(code, group, box)
  const packed = unpack(box, 2)
  if (!plain || !packed) return null
  const suite = suiteOf(packed.suite)
  try {
    const stored = JSON.parse(new TextDecoder().decode(plain)) as { sign: JsonWebKey; seal: JsonWebKey }
    const pair = async (jwk: JsonWebKey, algorithm: EcKeyImportParams, usages: [KeyUsage[], KeyUsage[]]): Promise<CryptoKeyPair> => ({
      privateKey: await crypto.subtle.importKey('jwk', { ...jwk, key_ops: undefined }, algorithm, false, usages[0]),
      publicKey: await crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, algorithm, true, usages[1]),
    })
    return {
      suite: suite.id,
      sign: await pair(stored.sign, ecdsa(suite), [['sign'], ['verify']]),
      seal: await pair(stored.seal, ecdh(suite), [['deriveBits'], []]),
    }
  } catch {
    return null
  }
}
