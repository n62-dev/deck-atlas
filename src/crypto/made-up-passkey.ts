import { toBase64Url, utf8, type Bytes } from './bytes'
import type { PasskeyAssertion } from './passkey'

/**
 * For tests only: a passkey of our own making (a WebCrypto P-256 key) that answers a challenge with the same structure as `navigator.credentials.get`,
 * so `verifyPasskeySignature` can be tried without a browser. Chromium's virtual authenticator isn't available in vitest.
 */
export interface MadeUpPasskey {
  /** The public key as the list stores it (SPKI). */
  spki: Bytes
  assert: (challenge: Bytes) => Promise<PasskeyAssertion>
}

const sha256 = async (data: Bytes): Promise<Bytes> => new Uint8Array(await crypto.subtle.digest('SHA-256', data))

/** `r` then `s` (32 bytes each) as DER: two whole numbers, with a zero in front if the top bit is set. */
function toDer(raw: Bytes): Bytes {
  const whole = (part: Bytes) => {
    let at = 0
    while (at < part.length - 1 && part[at] === 0) at++
    const digits = part.slice(at)
    return digits[0] & 0x80 ? new Uint8Array([0, ...digits]) : digits
  }
  const [r, s] = [whole(raw.slice(0, 32)), whole(raw.slice(32))]
  return new Uint8Array([0x30, 4 + r.length + s.length, 0x02, r.length, ...r, 0x02, s.length, ...s])
}

export async function makeUpPasskey(origin: string, rpId: string, { verified = true } = {}): Promise<MadeUpPasskey> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'])
  return {
    spki: new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey)),
    async assert(challenge) {
      const authenticatorData = new Uint8Array([...await sha256(utf8(rpId)), verified ? 0x05 : 0x01, 0, 0, 0, 1])
      const clientDataJSON = utf8(JSON.stringify({ type: 'webauthn.get', challenge: toBase64Url(challenge), origin, crossOrigin: false }))
      const signed = new Uint8Array([...authenticatorData, ...await sha256(clientDataJSON)])
      const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, signed))
      return { authenticatorData, clientDataJSON, signature: toDer(raw) }
    },
  }
}
