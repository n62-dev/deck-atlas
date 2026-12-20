import encodeQR from 'qr'
import decodeQR from 'qr/decode.js'

/** The trial page: see spikes/members/README.md. Everything here is made up and stays on the phone. */
const out = document.querySelector<HTMLPreElement>('#out')!
const say = (line: string) => { out.textContent += `${line}\n` }
const $ = (id: string) => document.getElementById(id)!
const enc = new TextEncoder()
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', hash: 'SHA-256' }, ECDH = { name: 'ECDH', namedCurve: 'P-256' }
const b64u = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const fromB64u = (text: string) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))
const sha256 = async (data: BufferSource) => new Uint8Array(await crypto.subtle.digest('SHA-256', data))

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => Object.assign(indexedDB.open('members-trial', 1), {
    onupgradeneeded: (e: Event) => (e.target as IDBOpenDBRequest).result.createObjectStore('keys'),
    onsuccess: (e: Event) => resolve((e.target as IDBOpenDBRequest).result), onerror: reject,
  }))
}
async function get<T>(key: string): Promise<T | undefined> {
  const d = await db()
  return new Promise(resolve => { const r = d.transaction('keys').objectStore('keys').get(key); r.onsuccess = () => resolve(r.result) })
}
async function put(key: string, value: unknown) {
  const d = await db()
  await new Promise(resolve => { const t = d.transaction('keys', 'readwrite'); t.objectStore('keys').put(value, key); t.oncomplete = resolve })
}

say(`${new Date().toISOString()} ${navigator.userAgent}`)
say(`installed: ${matchMedia('(display-mode: standalone)').matches}, secure: ${isSecureContext}, host: ${location.hostname}`)

$('keys').onclick = async () => {
  try {
    let kept = await get<{ made: string; opened: number; sign: CryptoKeyPair; seal: CryptoKeyPair }>('phone')
    if (!kept) {
      kept = { made: new Date().toISOString(), opened: 0, sign: await crypto.subtle.generateKey(ECDSA, false, ['sign', 'verify']), seal: await crypto.subtle.generateKey(ECDH, false, ['deriveBits']) }
      say('keys: made new ones')
    }
    kept.opened++
    await put('phone', kept)
    say(`keys: made ${kept.made}, opened ${kept.opened} times, private key extractable: ${kept.sign.privateKey.extractable}`)
    try { await crypto.subtle.exportKey('pkcs8', kept.sign.privateKey); say('keys: PROBLEM, the private key could be exported') } catch (e) { say(`keys: export refused (${(e as Error).name}), as it should`) }
    const data = enc.encode('made-up edit')
    const sig = await crypto.subtle.sign(SIGN, kept.sign.privateKey, data)
    say(`keys: signs and verifies: ${await crypto.subtle.verify(SIGN, kept.sign.publicKey, sig, data)}`)
    // Sealing: an ephemeral key on the sender's side, ECDH, HKDF, AES-GCM; opened with the phone's own key.
    const raw = await crypto.subtle.exportKey('raw', kept.seal.publicKey)
    const eph = await crypto.subtle.generateKey(ECDH, false, ['deriveBits'])
    const pub = await crypto.subtle.importKey('raw', raw, ECDH, false, [])
    const aes = async (priv: CryptoKey, other: CryptoKey) => crypto.subtle.importKey('raw', await crypto.subtle.deriveBits({ name: 'ECDH', public: other }, priv, 256), 'AES-GCM', false, ['encrypt', 'decrypt'])
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(eph.privateKey, pub), enc.encode('made-up group secret'))
    const opened = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await aes(kept.seal.privateKey, eph.publicKey), box)
    say(`keys: sealed and opened: ${new TextDecoder().decode(opened) === 'made-up group secret'}`)
    const storage = await navigator.storage?.estimate?.()
    say(`storage: persisted ${await navigator.storage?.persisted?.()}, used ${storage?.usage} of ${storage?.quota}`)
  } catch (e) { say(`keys: FAILED ${e}`) }
}

$('speed').onclick = async () => {
  for (const name of ['Ed25519', 'X25519', 'ML-DSA-65', 'ML-KEM-768']) {
    try { await crypto.subtle.generateKey({ name } as Algorithm, false, name.startsWith('X') || name.includes('KEM') ? ['deriveBits'] : ['sign', 'verify']); say(`webcrypto ${name}: yes`) } catch (e) { say(`webcrypto ${name}: no (${(e as Error).name})`) }
  }
  const pair = await crypto.subtle.generateKey(ECDSA, false, ['sign', 'verify'])
  const payloads = Array.from({ length: 2000 }, (_, i) => enc.encode(`{"suite":1,"group":"made-up","record":"decks/${i}","time":${i},"fields":{"label":"x${i}"}}`))
  let t = performance.now()
  const sigs: ArrayBuffer[] = []
  for (const p of payloads.slice(0, 300)) sigs.push(await crypto.subtle.sign(SIGN, pair.privateKey, p))
  say(`speed: sign ${((performance.now() - t) / 300).toFixed(2)} ms each`)
  while (sigs.length < payloads.length) sigs.push(sigs[sigs.length % 300])
  t = performance.now()
  for (let i = 0; i < 2000; i++) await crypto.subtle.verify(SIGN, pair.publicKey, sigs[i % 300], payloads[i % 300])
  say(`speed: verify one after another ${((performance.now() - t) / 2000).toFixed(3)} ms each`)
  t = performance.now()
  for (let i = 0; i < 2000; i += 50) await Promise.all(payloads.slice(i, i + 50).map((_, j) => crypto.subtle.verify(SIGN, pair.publicKey, sigs[(i + j) % 300], payloads[(i + j) % 300])))
  say(`speed: verify 50 at a time ${((performance.now() - t) / 2000).toFixed(3)} ms each`)
  t = performance.now()
  for (let i = 0; i < 2000; i++) await sha256(payloads[i])
  say(`speed: sha-256 of an edit ${((performance.now() - t) / 2000).toFixed(3)} ms each`)
}

/** The passkey as the admin's signer: made once; its public key kept; each list signed by a request with the phone's lock. */
$('passkey').onclick = async () => {
  try {
    const credential = await navigator.credentials.create({ publicKey: {
      rp: { name: 'Members trial', id: location.hostname }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'made-up admin', displayName: 'Made-up admin' },
      challenge: crypto.getRandomValues(new Uint8Array(32)), pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
      authenticatorSelection: { residentKey: 'discouraged', userVerification: 'required' }, attestation: 'none',
    } }) as PublicKeyCredential
    const response = credential.response as AuthenticatorAttestationResponse
    const spki = response.getPublicKey?.()
    say(`passkey: made, algorithm ${response.getPublicKeyAlgorithm?.()}, public key ${spki ? spki.byteLength + ' bytes' : 'NOT GIVEN (getPublicKey missing)'}, transports ${response.getTransports?.()}`)
    if (spki) await put('passkey', { id: credential.rawId, spki })
  } catch (e) { say(`passkey: FAILED ${(e as Error).name} ${(e as Error).message}`) }
}

/** DER (what WebAuthn gives) to r||s (what WebCrypto checks). */
function derToRaw(der: Uint8Array): Uint8Array {
  const raw = new Uint8Array(64)
  let at = 2
  for (const offset of [0, 32]) {
    const length = der[at + 1]
    let part = der.slice(at + 2, at + 2 + length)
    while (part.length > 32 && part[0] === 0) part = part.slice(1)
    raw.set(part, offset + 32 - part.length)
    at += 2 + length
  }
  return raw
}

$('sign').onclick = async () => {
  try {
    const kept = await get<{ id: ArrayBuffer; spki: ArrayBuffer }>('passkey')
    if (!kept) return say('sign: make the passkey first')
    const list = enc.encode(JSON.stringify({ suite: 1, group: 'made-up', version: Date.now(), phones: ['made-up'] }))
    const challenge = await sha256(list)
    const t = performance.now()
    const assertion = await navigator.credentials.get({ publicKey: { challenge, allowCredentials: [{ type: 'public-key', id: kept.id }], userVerification: 'required', rpId: location.hostname } }) as PublicKeyCredential
    const r = assertion.response as AuthenticatorAssertionResponse
    const waited = performance.now() - t
    // What every phone checks, with no server: the key, the challenge, the origin, the flags, the signature.
    const client = JSON.parse(new TextDecoder().decode(r.clientDataJSON))
    const auth = new Uint8Array(r.authenticatorData)
    const flags = auth[32]
    const rpOk = b64u(auth.slice(0, 32)) === b64u(await sha256(enc.encode(location.hostname)))
    const signed = new Uint8Array([...auth, ...(await sha256(r.clientDataJSON))])
    const key = await crypto.subtle.importKey('spki', kept.spki, ECDSA, false, ['verify'])
    const ok = await crypto.subtle.verify(SIGN, key, derToRaw(new Uint8Array(r.signature)), signed)
    say(`sign: waited ${Math.round(waited)} ms for the lock; type ${client.type}, challenge ${b64u(challenge) === client.challenge ? 'right' : 'WRONG'}, origin ${client.origin}, rp ${rpOk ? 'right' : 'WRONG'}, user present ${!!(flags & 1)}, verified by lock ${!!(flags & 4)}, backed up ${!!(flags & 16)}, signature ${ok ? 'VERIFIED' : 'NOT VERIFIED'}`)
    say(`sign: carried with the list: ${r.authenticatorData.byteLength} + ${r.clientDataJSON.byteLength} + ${r.signature.byteLength} bytes; extra clientData keys: ${Object.keys(client).filter(k => !['type', 'challenge', 'origin', 'crossOrigin'].includes(k)).join(',') || 'none'}`)
  } catch (e) { say(`sign: FAILED ${(e as Error).name} ${(e as Error).message}`) }
}

/** The largest code of the plan: code 2 of a hybrid suite, 1702 characters. */
const BIG = `https://atlas.n62.dev/#in=2.${'A'.repeat(11)}.${b64u(crypto.getRandomValues(new Uint8Array(32)))}.${b64u(crypto.getRandomValues(new Uint8Array(1213)))}`
$('show').onclick = () => {
  const modules = encodeQR(BIG, 'raw', { ecc: 'medium', border: 4 })
  const canvas = $('code') as HTMLCanvasElement
  canvas.hidden = false
  canvas.width = canvas.height = modules.length * 4
  const c = canvas.getContext('2d')!
  c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height); c.fillStyle = '#000'
  modules.forEach((row, y) => row.forEach((dark, x) => dark && c.fillRect(x * 4, y * 4, 4, 4)))
  say(`show: ${BIG.length} characters, ${modules.length - 8} squares across; starts ${BIG.slice(27, 40)}`)
}

$('scan').onclick = async () => {
  const video = $('video') as HTMLVideoElement
  video.hidden = false
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
  video.srcObject = stream
  await video.play()
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d', { willReadFrequently: true })!
  const start = performance.now()
  let tries = 0
  const look = () => {
    const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight))
    canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale)
    c.drawImage(video, 0, 0, canvas.width, canvas.height)
    tries++
    try {
      const text = decodeQR(c.getImageData(0, 0, canvas.width, canvas.height))
      say(`scan: read ${text.length} characters after ${((performance.now() - start) / 1000).toFixed(1)} s and ${tries} pictures; starts ${text.slice(27, 40)}`)
      stream.getTracks().forEach(track => track.stop()); video.hidden = true
    } catch {
      if (performance.now() - start > 30_000) { say(`scan: nothing read in 30 s (${tries} pictures)`); stream.getTracks().forEach(track => track.stop()) } else setTimeout(look, 125)
    }
  }
  look()
}

$('copy').onclick = () => navigator.clipboard.writeText(out.textContent ?? '').then(() => say('(copied)'), () => say('(copy failed: select the text by hand)'))

// Sends the text to the trial server on lin99 (spikes/members/report-server.py), so nothing has to be copied by hand.
$('send').onclick = () => fetch('./report', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: out.textContent ?? '' })
  .then(response => say(response.ok ? '(sent)' : `(send failed: ${response.status})`), () => say('(send failed: no connection)'))
