import { pack, toBase64Url, unpack, type Bytes } from './bytes'
import { ecdsa, type PhoneKeys, type PublicKeys } from './keys'
import { hashData, signedBytes, suiteOf, type Suite } from './suite'

/**
 * A signature is `<suite>.<signature>` (see `pack`). What is signed starts with the suite and our domain tag (see `signedBytes`), so a
 * signature made for another suite, purpose or data doesn't verify. Bad input gives false; only a suite this app doesn't know throws
 * (`UnknownSuiteError`: "update the app").
 */
const algorithm = (suite: Suite) => ({ name: 'ECDSA', hash: suite.hash })

const toNumber = (bytes: Uint8Array) => bytes.reduce((sum, byte) => (sum << 8n) | BigInt(byte), 0n)

/** A signature is `r` then `s`, each half of it. */
function highS(suite: Suite, signature: Uint8Array): boolean {
  return toNumber(signature.subarray(signature.length / 2)) > suite.order / 2n
}

/**
 * ECDSA lets anyone turn a signature into another valid one for the same data (`s` becomes `order - s`). We only ever make and accept the
 * low one, so a third phone can't make one edit look like two.
 */
function lowS(suite: Suite, signature: Bytes): Bytes {
  if (!highS(suite, signature)) return signature
  const half = signature.length / 2
  let flipped = suite.order - toNumber(signature.subarray(half))
  const low = new Uint8Array(signature)
  for (let at = signature.length - 1; at >= half; at--, flipped >>= 8n) low[at] = Number(flipped & 0xFFn)
  return low
}

/** Only the signing half of a phone's keys is used, so the recovery key (opened from its box) signs too. */
export async function sign(keys: Pick<PhoneKeys, 'suite'> & { sign: Pick<CryptoKeyPair, 'privateKey'> }, purpose: string, data: unknown): Promise<string> {
  const suite = suiteOf(keys.suite)
  const signature = new Uint8Array(await crypto.subtle.sign(algorithm(suite), keys.sign.privateKey, signedBytes(suite, purpose, data)))
  return pack(suite.id, lowS(suite, signature))
}

export async function verify(publicKeys: PublicKeys, purpose: string, data: unknown, signature: string): Promise<boolean> {
  const packed = unpack(signature, 1)
  // The suite of the key decides, not the number a sender wrote: a made-up number is refused, never "update the app".
  if (!packed || packed.suite !== publicKeys.suite) return false
  const suite = suiteOf(packed.suite)
  const [raw] = packed.parts
  if (raw.length % 2 !== 0 || highS(suite, raw)) return false
  try {
    const key = await crypto.subtle.importKey('raw', publicKeys.sign, ecdsa(suite), false, ['verify'])
    return await crypto.subtle.verify(algorithm(suite), key, raw, signedBytes(suite, purpose, data))
  } catch {
    return false
  }
}

/** The id of an edit: the hash of what is signed, never of the signature, which has other forms and other values each time. */
export async function editId(suiteId: number, data: unknown): Promise<string> {
  return toBase64Url(await hashData(suiteOf(suiteId), 'edit', data))
}
