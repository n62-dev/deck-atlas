import { joinRoom, type Room } from 'trystero'

/**
 * A phone for spikes/members/trystero.mjs: its own key pair as Trystero's identity, a list of allowed user ids, and one of two ways to
 * turn others away: `refuse` (sign() won't sign a handshake with someone not on the list) or `ignore` (connect, but send nothing).
 */
const SIGN = { name: 'ECDSA', hash: 'SHA-256' }
const b64u = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

/** Trystero's user id for a P-256 public key (identity.mjs, 0.27.0): base62 of SHA-256("trystero:uid:v1:x.y"), 22 characters. */
async function userIdOf(jwk: JsonWebKey): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`trystero:uid:v1:${jwk.x}.${jwk.y}`)))
  let value = digest.reduce((sum, byte) => (sum << 8n) | BigInt(byte), 0n) % 62n ** 22n
  let out = ''
  for (let i = 0; i < 22; i++) { out = B62[Number(value % 62n)] + out; value /= 62n }
  return out
}

const log: string[] = []
const note = (line: string) => { log.push(`${Math.round(performance.now())} ${line}`); document.querySelector('#out')!.textContent = log.join('\n') }
let peerConnections = 0
class Counted extends RTCPeerConnection {
  constructor(config?: RTCConfiguration) { super(config); peerConnections++ }
}

declare global { interface Window { me: Promise<string>; start: (options: { allowed: string[]; mode: 'refuse' | 'ignore'; rooms: string[] }) => Promise<void>; report: () => unknown } }

const pair = crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'])
const jwk = pair.then(keys => crypto.subtle.exportKey('jwk', keys.publicKey))
window.me = jwk.then(userIdOf)
const received: Record<string, number> = {}
const joined: string[] = []
const refused: string[] = []
const errors: string[] = []
let signs = 0

window.start = async ({ allowed, mode, rooms }) => {
  const keys = await pair
  const userId = await window.me
  const { x, y } = await jwk
  const identity = {
    userId, signPubJwk: { kty: 'EC', crv: 'P-256', x, y },
    sign: async (payload: Uint8Array) => {
      signs++
      const text = new TextDecoder().decode(payload)
      if (mode === 'refuse' && text.startsWith('["trystero:id-hs:')) {
        const parts = JSON.parse(text) as string[]
        const other = parts[9] === userId ? parts[10] : parts[9]
        if (!allowed.includes(other)) { refused.push(other.slice(0, 6)); throw new Error('not on the list') }
      }
      return new Uint8Array(await crypto.subtle.sign(SIGN, keys.privateKey, payload))
    },
  }
  for (const name of rooms) {
    const started = performance.now()
    const room: Room = joinRoom({
      appId: 'members-trial.invalid', password: `made-up ${name}`, identity, rtcPolyfill: Counted,
      rtcConfig: { iceServers: [] }, relayConfig: { urls: ['wss://relay.invalid'], warnOnRelayFailure: false },
    }, name)
    const records = room.makeAction<string>('records')
    records.onReceive(({ userId: from }) => mode !== 'ignore' || allowed.includes(from))
    records.onMessage((_, { userId: from }) => { received[`${name} ${from.slice(0, 6)}`] = (received[`${name} ${from.slice(0, 6)}`] ?? 0) + 1 })
    room.onPeerJoin(({ userId: from }) => {
      joined.push(`${name} ${from.slice(0, 6)} after ${Math.round(performance.now() - started)} ms`)
      note(`join ${name} ${from.slice(0, 6)}`)
      if (mode !== 'ignore' || allowed.includes(from)) void records.send('made-up records', { target: from })
    })
    room.onError(error => errors.push(`${name} ${error.code}`))
  }
}
window.report = () => ({ joined, received, refused: refused.length, refusedFrom: [...new Set(refused)], errors: [...new Set(errors)], errorCount: errors.length, peerConnections, signs })
