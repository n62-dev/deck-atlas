import { expect, it } from 'vitest'
import { fromBase64Url, utf8, type Bytes } from './bytes'
import { verifyPasskeySignature, type PasskeyAssertion } from './passkey'

// Recorded once from Chromium's virtual authenticator (made up: a passkey for `localhost`, nobody's), in the same way as the trial page signs a list.
const SPKI = fromBase64Url('MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEltkkHueGz7naAVMlTeYxy8ZKXqDDgp6AgAU59lnCRnJaOWEHH4x053N_MeHcXaXighkAoOoq7Pb2QxJqFChybw')!
const CHALLENGE = utf8('made-up list hash, 32 bytes long!').slice(0, 32)
const ORIGIN = 'http://localhost:4191'
const ASSERTION: PasskeyAssertion = {
  authenticatorData: fromBase64Url('SZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2MFAAAAAg')!,
  clientDataJSON: fromBase64Url('eyJ0eXBlIjoid2ViYXV0aG4uZ2V0IiwiY2hhbGxlbmdlIjoiYldGa1pTMTFjQ0JzYVhOMElHaGhjMmdzSURNeUlHSjVkR1Z6SUd4dmJtYyIsIm9yaWdpbiI6Imh0dHA6Ly9sb2NhbGhvc3Q6NDE5MSIsImNyb3NzT3JpZ2luIjpmYWxzZX0')!,
  signature: fromBase64Url('MEQCIB6j7eto0SmeBbSuP1oZZR9tkFnGqBXlKh6hyA3W1pWKAiAmHcMsDE8Q3L7Lu_042iO6U4glQXlaGxxq3kkVcK9W8A')!,
}

const check = (changes: Partial<PasskeyAssertion> = {}, challenge: Bytes = CHALLENGE, origin = ORIGIN, rpId = 'localhost', spki = SPKI) =>
  verifyPasskeySignature(spki, challenge, origin, rpId, { ...ASSERTION, ...changes })

/** The same bytes with one changed. */
const changed = (bytes: Bytes, at: number) => Uint8Array.from(bytes, (byte, index) => index === at ? byte ^ 1 : byte)
const clientWith = (change: (client: Record<string, unknown>) => void) => {
  const client = JSON.parse(new TextDecoder().decode(ASSERTION.clientDataJSON))
  change(client)
  return utf8(JSON.stringify(client))
}

it('accepts the recorded assertion', async () => {
  expect(await check()).toBe(true)
})

it('refuses another challenge, origin, host name or key', async () => {
  expect(await check({}, utf8('another list hash, 32 bytes!!!!').slice(0, 32))).toBe(false)
  expect(await check({}, CHALLENGE, 'https://atlas.n62.dev')).toBe(false)
  expect(await check({}, CHALLENGE, ORIGIN, 'atlas.n62.dev')).toBe(false)
  const other = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  expect(await check({}, CHALLENGE, ORIGIN, 'localhost', new Uint8Array(await crypto.subtle.exportKey('spki', other.publicKey)))).toBe(false)
})

it('refuses a changed signature, authenticator data or client data', async () => {
  expect(await check({ signature: changed(ASSERTION.signature, 10) })).toBe(false)
  expect(await check({ authenticatorData: changed(ASSERTION.authenticatorData, 36) })).toBe(false)
  expect(await check({ authenticatorData: changed(ASSERTION.authenticatorData, 5) })).toBe(false)
  expect(await check({ clientDataJSON: clientWith(client => { client.extra = 1 }) })).toBe(false)
})

it('refuses a signature that is not whole DER', async () => {
  expect(await check({ signature: ASSERTION.signature.slice(0, -1) })).toBe(false)
  expect(await check({ signature: new Uint8Array([...ASSERTION.signature, 0]) })).toBe(false)
  expect(await check({ signature: new Uint8Array() })).toBe(false)
})

it('refuses an assertion made without the phone’s lock, or one that is not a login', async () => {
  // These change what is signed too, so only the rule can refuse them: flags are checked before the signature.
  const flags = (value: number) => new Uint8Array(ASSERTION.authenticatorData.map((byte, index) => index === 32 ? value : byte))
  expect(await check({ authenticatorData: flags(0x01) })).toBe(false) // present, not verified
  expect(await check({ authenticatorData: flags(0x04) })).toBe(false) // verified, not present
  expect(ASSERTION.authenticatorData[32]).toBe(0x05) // the recording: present and verified
  expect(await check({ clientDataJSON: clientWith(client => { client.type = 'webauthn.create' }) })).toBe(false)
  expect(await check({ clientDataJSON: clientWith(client => { client.crossOrigin = true }) })).toBe(false)
  expect(await check({ clientDataJSON: utf8('not json') })).toBe(false)
})
