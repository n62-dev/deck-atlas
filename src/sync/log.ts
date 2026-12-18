import { getRelaySockets } from 'trystero'
import { Candidates } from './candidates'

/**
 * A log of what happens between this phone and the others, for the hotspot tests (et-18): one line per event, the newest `KEEP` kept on this
 * phone across reloads, never shared. It holds counts, states and types only: never the key, the room, names, records or addresses. To remove
 * it, see "Connection log (et-18)" in docs/data-and-sync.md.
 */

const KEY = 'connection-log'
export const KEEP = 2000

/** The commit the app was built from; set by `vite.config.ts`. */
declare const __BUILD__: string

const storage = (): Storage | undefined => globalThis.localStorage

export function readLog(): string[] {
  return storage()?.getItem(KEY)?.split('\n') ?? []
}

/** Adds a line `HH:MM:SS.mmm event details`. Read and written each time, so two tabs of the app don't drop each other's lines. */
export function note(event: string, details: string | number = ''): void {
  const now = new Date()
  const time = `${now.toTimeString().slice(0, 8)}.${String(now.getMilliseconds()).padStart(3, '0')}`
  const lines = [...readLog(), `${time} ${event} ${details}`.trim()]
  try {
    storage()?.setItem(KEY, lines.slice(-KEEP).join('\n'))
  } catch {
    // Storage full or blocked: the log is only an aid.
  }
}

/** A phone's peer id, cut so that lines can be told apart and nothing more. */
export const short = (peerId: string) => peerId.slice(0, 4)

/** The kind of an error only, never its message: messages may hold the room. */
export function kindOf(error: unknown): string {
  const { code, kind, name } = (error ?? {}) as { code?: string; kind?: string; name?: string }
  return code ?? kind ?? name ?? 'unknown'
}

/** Notes the app's start, then the connection to the internet, the page being hidden or shown, and the relays' sockets. Once, from main.ts. */
export function logStart(): void {
  const installed = matchMedia('(display-mode: standalone)').matches ? 'installed' : 'tab'
  const net = (navigator as { connection?: { type?: string } }).connection?.type ?? '-'
  const online = navigator.onLine ? 'online' : 'offline'
  note('start', `${new Date().toLocaleDateString('sv')} build ${__BUILD__}, ${installed}, ${online}, net ${net}, ${navigator.userAgent}`)
  void cameraPermission().then(state => note('camera', state))
  addEventListener('online', () => note('online'))
  addEventListener('offline', () => note('offline'))
  document.addEventListener('visibilitychange', () => note(document.visibilityState === 'visible' ? 'shown' : 'hidden'))
  // Often, so that a socket's state is seen near when it changed.
  setInterval(watchRelays, 250)
}

/** Without the camera allowed, browsers hide this phone's address in the Wi-Fi behind a `.local` name. */
async function cameraPermission(): Promise<string> {
  try {
    return (await navigator.permissions.query({ name: 'camera' as PermissionName })).state
  } catch {
    return 'unknown'
  }
}

const seen = new WeakSet<WebSocket>()

/** Trystero opens a socket per relay and a new one when it reconnects; each is watched from when it is first seen. */
function watchRelays() {
  for (const [url, socket] of Object.entries(getRelaySockets())) {
    if (seen.has(socket)) continue
    seen.add(socket)
    const relay = `relay ${new URL(url).host}`
    note(relay, ['connecting', 'open', 'closing', 'closed'][socket.readyState])
    socket.addEventListener('open', () => note(relay, 'open'))
    socket.addEventListener('error', () => note(relay, 'failed'))
    socket.addEventListener('close', event => note(relay, `closed ${event.code}`))
  }
}

let LoggedPeerConnection: typeof RTCPeerConnection | undefined
let made = 0

/**
 * For Trystero's `rtcPolyfill`: a browser connection that notes its ICE states, and when connected, failed or still checking after 5 s the
 * types of the candidates (host, mdns, srflx, prflx, relay) and the shapes of those sent and got (`candidates.ts`), never their addresses.
 * Undefined where there is none (unit tests).
 */
export function loggedPeerConnection(): typeof RTCPeerConnection | undefined {
  if (typeof RTCPeerConnection === 'undefined') return undefined
  LoggedPeerConnection ??= class extends RTCPeerConnection {
    constructor(config?: RTCConfiguration) {
      super(config)
      // Numbered at its first change: Trystero makes offers ahead that are mostly never used.
      let number = 0
      const withTypes = async (state: string) => {
        note('ice', `#${number} ${state}, ${await candidateTypes(this, state !== 'connected').catch(kindOf)}`)
        note('ice', `#${number} ${this.#candidates.summary()}`)
      }
      this.addEventListener('icecandidate', ({ candidate }) => this.#candidates.add('sent', candidate?.candidate))
      this.addEventListener('icecandidateerror', event => this.#candidates.error(String((event as RTCPeerConnectionIceErrorEvent).errorCode)))
      this.addEventListener('iceconnectionstatechange', () => {
        number ||= ++made
        const state = this.iceConnectionState
        if (state === 'connected' || state === 'failed') void withTypes(state)
        else note('ice', `#${number} ${state}`)
        // Trystero gives up after 15 s without a 'failed'; this shows what was tried.
        const stillChecking = () => this.iceConnectionState === 'checking' && void withTypes('still checking after 5 s')
        if (state === 'checking') setTimeout(stillChecking, 5000)
      })
    }

    #candidates = new Candidates()

    // The other phone's candidates come one by one, and some in its description.
    override async addIceCandidate(candidate?: RTCIceCandidateInit | null): Promise<void> {
      this.#candidates.add('got', candidate?.candidate)
      try {
        await super.addIceCandidate(candidate)
      } catch (error) {
        this.#candidates.error(`addIceCandidate ${(error as Error | undefined)?.name ?? 'unknown'}`)
        throw error
      }
    }

    override async setRemoteDescription(description: RTCSessionDescriptionInit): Promise<void> {
      for (const line of description.sdp?.split(/\r?\n/) ?? []) if (line.startsWith('a=candidate:')) this.#candidates.add('got', line)
      return super.setRemoteDescription(description)
    }
  }
  return LoggedPeerConnection
}

/**
 * "pair host/srflx, offered host 2 srflx 1 / mdns 1": the pair in use, then what this phone and the other offered. When it `failing`, also how
 * many pairs were tried, and the checks sent on them and answered.
 */
async function candidateTypes(connection: RTCPeerConnection, failing: boolean): Promise<string> {
  const stats = [...(await connection.getStats()).values()]
  const typeOf = (id?: string) => {
    const candidate = stats.find(stat => stat.id === id)
    return candidate?.candidateType === 'host' && String(candidate.address ?? '').endsWith('.local') ? 'mdns' : candidate?.candidateType
  }
  const counted = (side: string) => {
    const types = stats.filter(stat => stat.type === side).map(stat => typeOf(stat.id))
    return [...new Set(types)].map(type => `${type} ${types.filter(other => other === type).length}`).join(' ') || 'none'
  }
  // Chrome and Safari name the pair in the transport, Firefox marks it as selected.
  const pairId = stats.find(stat => stat.type === 'transport')?.selectedCandidatePairId
  const pair = stats.find(stat => stat.type === 'candidate-pair' && (stat.id === pairId || stat.selected))
  const used = pair ? `pair ${typeOf(pair.localCandidateId)}/${typeOf(pair.remoteCandidateId)}, ` : ''
  const pairs = stats.filter(stat => stat.type === 'candidate-pair')
  const sum = (field: string) => pairs.reduce((total, stat) => total + (Number(stat[field]) || 0), 0)
  const tried = failing ? `, pairs ${pairs.length}, requests ${sum('requestsSent')}, responses ${sum('responsesReceived')}` : ''
  return `${used}offered ${counted('local-candidate')} / ${counted('remote-candidate')}${tried}`
}
