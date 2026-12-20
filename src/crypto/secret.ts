import { pack, toBase64Url, unpack, utf8, type Bytes } from './bytes'
import { aesKey, decrypt, encrypt } from './seal'
import { domainTag, suiteOf } from './suite'

/**
 * The group secret (docs/members-design.md section 3): 256 random bits, numbered, never shown. It locks files and gives the group's room its name and
 * password. The admin's phone makes a new one, with the next number, whenever a phone is removed (`makeGift` in gift.ts hands it on); old ones stay on the
 * phones to open old files. Only AES-256-GCM and HKDF touch it, which a quantum computer doesn't threaten (section 6); how it travels is sealing, in gift.ts.
 */

export const SECRET_BYTES = 32

export interface GroupSecret {
  number: number
  bytes: Bytes
}

export function newGroupSecret(number: number): GroupSecret {
  if (!Number.isSafeInteger(number) || number < 1) throw new RangeError('A secret is numbered from 1')
  return { number, bytes: crypto.getRandomValues(new Uint8Array(SECRET_BYTES)) }
}

/** Where the group's phones meet: a name (what the relays see, hashed) and the password of the room. Both from the secret and the group, so a new secret is a new room. */
export async function roomOf(suiteId: number, secret: GroupSecret, group: string): Promise<{ name: string; password: string }> {
  const suite = suiteOf(suiteId)
  const material = await crypto.subtle.importKey('raw', secret.bytes, 'HKDF', false, ['deriveBits'])
  const info = utf8(`${suite.id}\n${domainTag('room')}\n${group}\n${secret.number}`)
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: suite.hash, salt: new Uint8Array(), info }, material, 256))
  return { name: toBase64Url(bits.subarray(0, 16)), password: toBase64Url(bits.subarray(16)) }
}

/** The context binds a box to its group, its secret's number and what it is for, so one can't be passed off as another. */
const contextOf = (group: string, number: number) => `${group}\n${number}`

/** `<suite>.<iv>.<encrypted>`: some bytes locked with the secret for one purpose (a word such as `file`). */
export async function lock(suiteId: number, secret: GroupSecret, group: string, purpose: string, plain: Bytes): Promise<string> {
  const suite = suiteOf(suiteId)
  const [iv, encrypted] = await encrypt(await aesKey(suite, purpose, secret.bytes, contextOf(group, secret.number)), plain)
  return pack(suite.id, iv, encrypted)
}

/** null if the secret, group, number or purpose is wrong, or anything was changed. Throws `UnknownSuiteError` for a suite this app doesn't know. */
export async function unlock(secret: GroupSecret, group: string, purpose: string, box: unknown): Promise<Bytes | null> {
  const packed = unpack(box, 2)
  if (!packed) return null
  const key = await aesKey(suiteOf(packed.suite), purpose, secret.bytes, contextOf(group, secret.number))
  return decrypt(key, packed.parts[0], packed.parts[1])
}
