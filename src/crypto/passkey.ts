import { toBase64Url, utf8, type Bytes } from './bytes'

/**
 * The admin's passkey, checked with no server: what `navigator.credentials.get` gave, against the key stored in the member list. A passkey is
 * always ES256 (P-256 and SHA-256), whatever the suite, and never quantum-safe: that is why an admin action is also signed by the
 * admin phone's own key (section 3 of docs/members-design.md).
 */
export interface PasskeyAssertion {
  authenticatorData: Bytes
  clientDataJSON: Bytes
  /** In DER, as the browser gives it. */
  signature: Bytes
}

const USER_PRESENT = 0x01
const USER_VERIFIED = 0x04

/** DER (what WebAuthn gives) to `r` then `s`, 32 bytes each (what WebCrypto checks). null if it isn't two whole numbers. */
function derToRaw(der: Bytes): Bytes | null {
  if (der[0] !== 0x30 || der[1] !== der.length - 2) return null
  const raw = new Uint8Array(64)
  let at = 2
  for (const offset of [0, 32]) {
    const length = der[at + 1]
    let part = der.slice(at + 2, at + 2 + length)
    if (der[at] !== 0x02 || part.length !== length) return null
    while (part.length > 32 && part[0] === 0) part = part.slice(1)
    if (part.length === 0 || part.length > 32) return null
    raw.set(part, offset + 32 - part.length)
    at += 2 + length
  }
  return at === der.length ? raw : null
}

const sha256 = async (data: Bytes): Promise<Bytes> => new Uint8Array(await crypto.subtle.digest('SHA-256', data))

/**
 * true only if the assertion is a login (not a new passkey) for this challenge, origin and `rpId` (the host name), the phone's lock was used and
 * the signature is from the key in the list (`spki`, 91 bytes). The challenge is what was signed: in the plan, the hash of the list.
 */
export async function verifyPasskeySignature(spki: Bytes, challenge: Bytes, origin: string, rpId: string, assertion: PasskeyAssertion): Promise<boolean> {
  try {
    const client = JSON.parse(new TextDecoder().decode(assertion.clientDataJSON))
    const data = assertion.authenticatorData
    const flags = data[32]
    const raw = derToRaw(assertion.signature)
    if (!raw || client.type !== 'webauthn.get' || client.challenge !== toBase64Url(challenge) || client.origin !== origin || client.crossOrigin === true) return false
    if (toBase64Url(data.subarray(0, 32)) !== toBase64Url(await sha256(utf8(rpId)))) return false
    if ((flags & USER_PRESENT) === 0 || (flags & USER_VERIFIED) === 0) return false
    const key = await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    const signed = new Uint8Array([...data, ...await sha256(assertion.clientDataJSON)])
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw, signed)
  } catch {
    return false
  }
}

// --- In the browser: making a passkey and asking for it (WebAuthn). Not testable in Node; `e2e/passkey.spec.ts` uses Chromium's virtual authenticator. ---

/** A passkey just made: the credential's id (kept on this phone only, to ask for it later) and its public key as the member list stores it. */
export interface MadePasskey {
  id: Bytes
  spki: Bytes
}

/** The person's lock (fingerprint, PIN, a password manager or a security key) makes the key. `rpId` is the page's host name, which the list stores too. Throws if the person cancels. */
export async function createPasskey(rpId: string, userName: string): Promise<MadePasskey> {
  const credential = await navigator.credentials.create({
    publicKey: {
      rp: { name: 'Deck Atlas', id: rpId },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: userName, displayName: userName },
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
      authenticatorSelection: { residentKey: 'discouraged', userVerification: 'required' },
      attestation: 'none',
    },
  }) as PublicKeyCredential | null
  const spki = credential && (credential.response as AuthenticatorAttestationResponse).getPublicKey?.()
  if (!credential || !spki) throw new Error('This browser gave no public key for the passkey')
  return { id: new Uint8Array(credential.rawId), spki: new Uint8Array(spki) }
}

/** Asks for the person's lock for this challenge: the signer an admin action takes (`signList`). `ids` are the credentials of the list's passkeys: whichever one the person has answers. */
export const askPasskey = (ids: Bytes | Bytes[], rpId: string) => async (challenge: Bytes): Promise<PasskeyAssertion> => {
  const allowCredentials = (Array.isArray(ids) ? ids : [ids]).map(id => ({ type: 'public-key' as const, id }))
  const got = await navigator.credentials.get({ publicKey: { challenge, rpId, allowCredentials, userVerification: 'required' } }) as PublicKeyCredential | null
  if (!got) throw new Error('No passkey answered')
  const { authenticatorData, clientDataJSON, signature } = got.response as AuthenticatorAssertionResponse
  return { authenticatorData: new Uint8Array(authenticatorData), clientDataJSON: new Uint8Array(clientDataJSON), signature: new Uint8Array(signature) }
}
