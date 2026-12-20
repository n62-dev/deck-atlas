import { pack, unpack, type Bytes } from './bytes'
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

/** `<suite>.<iv>.<encrypted>`: the recovery key (any bytes) locked with the code. */
export async function sealRecoveryKey(suiteId: number, code: string, key: Bytes): Promise<string> {
  const suite = suiteOf(suiteId)
  const bytes = codeBytes(code)
  if (!bytes) throw new RangeError('Not a recovery code')
  const [iv, encrypted] = await encrypt(await aesKey(suite, 'recovery', bytes, ''), key)
  return pack(suite.id, iv, encrypted)
}

/** null if the code is wrong or the box was changed. Throws `UnknownSuiteError` for a suite this app doesn't know. */
export async function openRecoveryKey(code: string, box: string): Promise<Bytes | null> {
  const packed = unpack(box, 2)
  const bytes = codeBytes(code)
  if (!packed) return null
  const suite = suiteOf(packed.suite)
  return bytes && await decrypt(await aesKey(suite, 'recovery', bytes, ''), packed.parts[0], packed.parts[1])
}
